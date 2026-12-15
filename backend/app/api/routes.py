from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.auth.security import create_access_token, hash_password, verify_password
from app.core.config import settings
from app.database.session import get_db
from app.export.docx_export import build_magazine_docx
from app.models.entities import Category, Favorite, Magazine, MessagePreference, QuickMessage, UsageLog, User
from app.schemas.dto import (
    CategoryIn,
    CategoryOut,
    LoginIn,
    MagazineIn,
    MagazineOut,
    MessageBulkIn,
    MessageIn,
    MessageOrderIn,
    MessageOut,
    PasswordChangeIn,
    SetupAdminIn,
    TokenOut,
    UsageIn,
    UsageOut,
    UserIn,
    UserOut,
    UserUpdate,
)

router = APIRouter(prefix="/api")
VALID_SCOPES = {"user", "company"}
VALID_ROLES = {"agent", "admin"}
VALID_CHANNELS = {"crm", "gmail", "whatsapp"}


def validate_channel(channel: str) -> str:
    value = str(channel or "crm").strip().lower()
    if value not in VALID_CHANNELS:
        raise HTTPException(status_code=422, detail="Canal inválido")
    return value


def is_admin(user: User) -> bool:
    return user.role == "admin"


def require_admin(user: User):
    if not is_admin(user):
        raise HTTPException(status_code=403, detail="Apenas administradores podem acessar este recurso")


def validate_scope(scope: str):
    if scope not in VALID_SCOPES:
        raise HTTPException(status_code=422, detail="Escopo inválido")


def validate_role(role: str):
    if role not in VALID_ROLES:
        raise HTTPException(status_code=422, detail="Perfil inválido")


def ensure_company_scope_allowed(scope: str, user: User):
    validate_scope(scope)
    if scope == "company" and not is_admin(user):
        raise HTTPException(status_code=403, detail="Apenas administradores podem gerenciar itens da empresa")


def can_manage_message(message: QuickMessage, user: User) -> bool:
    if is_admin(user):
        return True
    if message.scope == "company":
        return False
    return message.owner_user_id == user.id


def get_visible_message(message_id: int, channel: str, user: User, db: Session) -> QuickMessage:
    message = db.get(QuickMessage, message_id)
    if not message or not message.is_active or message.channel != validate_channel(channel):
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    if is_admin(user):
        return message
    if message.scope != "company" and message.magazine_id is None and message.owner_user_id != user.id:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    return message


def get_visible_category(category_id: int, scope: str, user: User, db: Session) -> Category:
    category = db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
    if is_admin(user):
        return category
    if category.scope == "company":
        return category
    if category.owner_user_id == user.id and scope == "user":
        return category
    raise HTTPException(status_code=403, detail="Categoria não permitida para este item")


def get_message_preference(message_id: int, user: User, db: Session) -> MessagePreference:
    preference = db.query(MessagePreference).filter(
        MessagePreference.user_id == user.id,
        MessagePreference.message_id == message_id,
    ).first()
    if preference:
        return preference
    preference = MessagePreference(user_id=user.id, message_id=message_id)
    db.add(preference)
    db.flush()
    return preference


def normalize_key(value: str) -> str:
    normalized = "".join(ch.lower() if ch.isalnum() else "-" for ch in value.strip())
    while "--" in normalized:
        normalized = normalized.replace("--", "-")
    return normalized.strip("-")


def magazine_from_title(title: str | None, db: Session) -> Magazine | None:
    """Acha a revista pelo prefixo do título ("Revista - título"), para versões antigas da extensão."""
    value = str(title or "").strip()
    if " - " not in value:
        return None
    key = normalize_key(value.split(" - ", 1)[0])
    if not key:
        return None
    return db.query(Magazine).filter(Magazine.key == key, Magazine.is_active.is_(True)).first()


def resolve_magazine_id(item: MessageIn, db: Session, current: int | None = None) -> int | None:
    if "magazine_id" in item.model_fields_set:
        if item.magazine_id is None:
            return None
        magazine = db.get(Magazine, item.magazine_id)
        if not magazine or not magazine.is_active:
            raise HTTPException(status_code=422, detail="Revista nao encontrada")
        return magazine.id
    found = magazine_from_title(item.title, db)
    return found.id if found else current


VALID_SEND_MODES = {"split", "together"}


def resolve_send_mode(item: MessageIn, current: str | None = None) -> str | None:
    if "send_mode" not in item.model_fields_set:
        return current
    if item.send_mode is None:
        return None
    if item.send_mode not in VALID_SEND_MODES:
        raise HTTPException(status_code=422, detail="Modo de envio inválido")
    return item.send_mode


def serialize_messages(rows: list[QuickMessage], user: User, db: Session) -> list[MessageOut]:
    category_ids = {row.category_id for row in rows}
    categories = {row.id: row for row in db.query(Category).filter(Category.id.in_(category_ids)).all()} if category_ids else {}
    magazine_ids = {row.magazine_id for row in rows if row.magazine_id}
    magazines = {row.id: row for row in db.query(Magazine).filter(Magazine.id.in_(magazine_ids)).all()} if magazine_ids else {}
    favorite_ids = {fav.message_id for fav in db.query(Favorite).filter(Favorite.user_id == user.id).all()}
    preferences = {
        pref.message_id: pref
        for pref in db.query(MessagePreference).filter(MessagePreference.user_id == user.id).all()
    }
    owner_ids = {row.owner_user_id for row in rows if row.owner_user_id}
    owners = {row.id: row.name for row in db.query(User).filter(User.id.in_(owner_ids)).all()} if owner_ids else {}
    usage = {
        message_id: (count, last_used)
        for message_id, count, last_used in db.query(
            UsageLog.message_id, func.count(UsageLog.id), func.max(UsageLog.created_at)
        ).filter(UsageLog.user_id == user.id).group_by(UsageLog.message_id).all()
    }
    output = []
    for row in rows:
        preference = preferences.get(row.id)
        output.append(MessageOut.model_validate(row, from_attributes=True).model_copy(update={
            "category": categories.get(row.category_id),
            "magazine": magazines.get(row.magazine_id) if row.magazine_id else None,
            "is_favorite": row.id in favorite_ids,
            "is_pinned": preference.is_pinned if preference else False,
            "sort_order": preference.sort_order if preference else 0,
            "can_edit": can_manage_message(row, user),
            "owner_name": owners.get(row.owner_user_id) if row.owner_user_id else None,
            "my_use_count": usage.get(row.id, (0, None))[0],
            "my_last_used_at": usage.get(row.id, (0, None))[1],
        }))
    return output


@router.post("/auth/login", response_model=TokenOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")
    return TokenOut(access_token=create_access_token(user.email))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.put("/me/password")
def change_password(payload: PasswordChangeIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=401, detail="Senha atual inválida")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"ok": True}


@router.get("/admin/users", response_model=list[UserOut])
def list_users(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    return db.query(User).order_by(User.name.asc()).all()


@router.post("/admin/users", response_model=UserOut)
def create_user(payload: UserIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    validate_role(payload.role)
    exists = db.query(User).filter(User.email == payload.email).first()
    if exists:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")
    row = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.put("/admin/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, payload: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    validate_role(payload.role)
    row = db.get(User, user_id)
    if not row:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    exists = db.query(User).filter(User.email == payload.email, User.id != user_id).first()
    if exists:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")
    row.name = payload.name
    row.email = payload.email
    row.role = payload.role
    row.is_active = payload.is_active
    if payload.password:
        row.password_hash = hash_password(payload.password)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/admin/users/{user_id}")
def deactivate_user(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    row = db.get(User, user_id)
    if not row:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    row.is_active = False
    db.commit()
    return {"ok": True}


@router.get("/admin/usage", response_model=list[UsageOut])
def list_usage(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    return db.query(UsageLog).order_by(UsageLog.created_at.desc()).limit(200).all()


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if is_admin(user):
        return db.query(Category).order_by(Category.name.asc()).all()
    return db.query(Category).filter((Category.scope == "company") | (Category.owner_user_id == user.id)).order_by(Category.name.asc()).all()


@router.post("/categories", response_model=CategoryOut)
def create_category(payload: CategoryIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ensure_company_scope_allowed(payload.scope, user)
    category = Category(
        name=payload.name,
        icon=payload.icon[:20],
        scope=payload.scope,
        owner_user_id=None if payload.scope == "company" else user.id,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.get("/magazines", response_model=list[MagazineOut])
def list_magazines(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Magazine).filter(Magazine.is_active.is_(True)).order_by(Magazine.name.asc()).all()


@router.post("/magazines", response_model=MagazineOut)
def create_magazine(payload: MagazineIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    name = payload.name.strip()
    key = normalize_key(name)
    if not key:
        raise HTTPException(status_code=422, detail="Nome de revista invalido")

    existing = db.query(Magazine).filter(Magazine.key == key).first()
    if existing:
        existing.name = name
        existing.is_active = True
        db.commit()
        db.refresh(existing)
        return existing

    magazine = Magazine(name=name, key=key)
    db.add(magazine)
    db.commit()
    db.refresh(magazine)
    return magazine


@router.put("/magazines/{magazine_id}", response_model=MagazineOut)
def update_magazine(magazine_id: int, payload: MagazineIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    magazine = db.get(Magazine, magazine_id)
    if not magazine or not magazine.is_active:
        raise HTTPException(status_code=404, detail="Revista nao encontrada")

    name = payload.name.strip()
    key = normalize_key(name)
    if not key:
        raise HTTPException(status_code=422, detail="Nome de revista invalido")

    duplicate = db.query(Magazine).filter(Magazine.key == key, Magazine.id != magazine_id).first()
    if duplicate and duplicate.is_active:
        raise HTTPException(status_code=409, detail="Ja existe uma revista com este nome")
    if duplicate and not duplicate.is_active:
        duplicate.name = name
        duplicate.is_active = True
        magazine.is_active = False
        db.commit()
        db.refresh(duplicate)
        return duplicate

    magazine.name = name
    magazine.key = key
    db.commit()
    db.refresh(magazine)
    return magazine


@router.delete("/magazines/{magazine_id}")
def delete_magazine(magazine_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    magazine = db.get(Magazine, magazine_id)
    if not magazine or not magazine.is_active:
        raise HTTPException(status_code=404, detail="Revista nao encontrada")
    magazine.is_active = False
    db.commit()
    return {"ok": True}


@router.get("/magazines/{magazine_id}/export.docx")
def export_magazine_docx(magazine_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    magazine = db.get(Magazine, magazine_id)
    if not magazine:
        raise HTTPException(status_code=404, detail="Revista nao encontrada")
    query = db.query(QuickMessage).filter(
        QuickMessage.is_active.is_(True), QuickMessage.magazine_id == magazine.id, QuickMessage.channel == channel
    )
    if not is_admin(user):
        query = query.filter(
            (QuickMessage.scope == "company")
            | (QuickMessage.owner_user_id == user.id)
            | (QuickMessage.magazine_id.is_not(None))
        )
    rows = query.all()
    category_ids = {row.category_id for row in rows}
    categories = {row.id: row.name for row in db.query(Category).filter(Category.id.in_(category_ids)).all()} if category_ids else {}
    content = build_magazine_docx(magazine.name, rows, categories)
    filename = f"Perguntas e respostas - {magazine.name}.docx"
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"},
    )


@router.get("/messages", response_model=list[MessageOut])
def list_messages(channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    query = db.query(QuickMessage).filter(QuickMessage.is_active.is_(True), QuickMessage.channel == channel)
    if not is_admin(user):
        # Mensagens de uma revista ficam para todos que selecionarem a revista.
        query = query.filter(
            (QuickMessage.scope == "company")
            | (QuickMessage.owner_user_id == user.id)
            | (QuickMessage.magazine_id.is_not(None))
        )
    output = serialize_messages(query.all(), user, db)
    return sorted(output, key=lambda item: (not item.is_pinned, item.sort_order, item.title.lower()))


@router.post("/messages", response_model=MessageOut)
def create_message(payload: MessageIn, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    ensure_company_scope_allowed(payload.scope, user)
    get_visible_category(payload.category_id, payload.scope, user, db)
    message = QuickMessage(
        title=payload.title,
        content=payload.content,
        category_id=payload.category_id,
        magazine_id=resolve_magazine_id(payload, db),
        send_mode=resolve_send_mode(payload),
        scope=payload.scope,
        owner_user_id=None if payload.scope == "company" else user.id,
        channel=channel,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return serialize_messages([message], user, db)[0]


@router.post("/messages/bulk", response_model=list[MessageOut])
def create_messages_bulk(payload: MessageBulkIn, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    created = []
    for item in payload.messages:
        ensure_company_scope_allowed(item.scope, user)
        get_visible_category(item.category_id, item.scope, user, db)
        message = QuickMessage(
            title=item.title,
            content=item.content,
            category_id=item.category_id,
            magazine_id=resolve_magazine_id(item, db),
            send_mode=resolve_send_mode(item),
            scope=item.scope,
            owner_user_id=None if item.scope == "company" else user.id,
            channel=channel,
        )
        db.add(message)
        created.append(message)

    db.commit()
    for message in created:
        db.refresh(message)
    return serialize_messages(created, user, db)


@router.put("/messages/{message_id}", response_model=MessageOut)
def update_message(message_id: int, payload: MessageIn, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    message = db.get(QuickMessage, message_id)
    if not message or not message.is_active or message.channel != channel or not can_manage_message(message, user):
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    ensure_company_scope_allowed(payload.scope, user)
    get_visible_category(payload.category_id, payload.scope, user, db)
    message.title = payload.title
    message.content = payload.content
    message.category_id = payload.category_id
    message.magazine_id = resolve_magazine_id(payload, db, current=message.magazine_id)
    message.send_mode = resolve_send_mode(payload, current=message.send_mode)
    message.scope = payload.scope
    message.owner_user_id = None if payload.scope == "company" else (message.owner_user_id if is_admin(user) and message.owner_user_id else user.id)
    db.commit()
    db.refresh(message)
    return serialize_messages([message], user, db)[0]


@router.delete("/messages/{message_id}")
def delete_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    message = db.get(QuickMessage, message_id)
    if not message or not message.is_active or message.channel != channel or not can_manage_message(message, user):
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    message.is_active = False
    db.commit()
    return {"ok": True}


@router.post("/messages/{message_id}/restore", response_model=MessageOut)
def restore_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    message = db.get(QuickMessage, message_id)
    if not message or message.is_active or message.channel != channel or not can_manage_message(message, user):
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    message.is_active = True
    db.commit()
    db.refresh(message)
    return serialize_messages([message], user, db)[0]


@router.post("/messages/{message_id}/favorite")
def favorite_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_visible_message(message_id, channel, user, db)
    exists = db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.message_id == message_id).first()
    if not exists:
        db.add(Favorite(user_id=user.id, message_id=message_id))
        db.commit()
    return {"ok": True}


@router.delete("/messages/{message_id}/favorite")
def unfavorite_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_visible_message(message_id, channel, user, db)
    db.query(Favorite).filter(Favorite.user_id == user.id, Favorite.message_id == message_id).delete()
    db.commit()
    return {"ok": True}


@router.post("/messages/{message_id}/pin")
def pin_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_visible_message(message_id, channel, user, db)
    preference = get_message_preference(message_id, user, db)
    preference.is_pinned = True
    db.commit()
    return {"ok": True}


@router.delete("/messages/{message_id}/pin")
def unpin_message(message_id: int, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_visible_message(message_id, channel, user, db)
    preference = get_message_preference(message_id, user, db)
    preference.is_pinned = False
    db.commit()
    return {"ok": True}


@router.post("/messages/reorder")
def reorder_messages(payload: MessageOrderIn, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    channel = validate_channel(channel)
    message_ids = list(dict.fromkeys(payload.message_ids))
    if len(message_ids) != len(payload.message_ids):
        raise HTTPException(status_code=422, detail="Lista de mensagens duplicada")

    for index, message_id in enumerate(message_ids):
        get_visible_message(message_id, channel, user, db)
        preference = get_message_preference(message_id, user, db)
        if preference.is_pinned:
            raise HTTPException(status_code=409, detail="Desfixe a mensagem antes de mover")
        preference.sort_order = index

    db.commit()
    return {"ok": True}


@router.post("/messages/{message_id}/usage")
def log_message_usage(message_id: int, payload: UsageIn, channel: str = "crm", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_visible_message(message_id, channel, user, db)
    db.add(UsageLog(user_id=user.id, message_id=message_id, source=payload.source[:40]))
    db.commit()
    return {"ok": True}


@router.post("/setup/dev")
def setup_dev(db: Session = Depends(get_db)):
    if settings.env != "dev":
        raise HTTPException(status_code=404, detail="Setup disponível apenas em ambiente dev")
    if db.query(User).filter(User.email == "admin@futurecrm.com").first():
        return {"ok": True, "email": "admin@futurecrm.com", "password": "123456"}
    user = User(name="Admin Future", email="admin@futurecrm.com", password_hash=hash_password("123456"), role="admin")
    db.add(user)
    db.flush()
    cat = Category(name="Editorial", icon="books", scope="company")
    db.add(cat)
    db.flush()
    db.add(QuickMessage(
        title="Solicitar ORCID",
        content="Olá, {{nome}}. Para prosseguirmos, precisamos do seu ORCID. Você pode criar gratuitamente em: https://orcid.org/register",
        category_id=cat.id,
        scope="company",
    ))
    db.commit()
    return {"ok": True, "email": "admin@futurecrm.com", "password": "123456"}


@router.post("/setup/first-admin", response_model=UserOut)
def setup_first_admin(payload: SetupAdminIn, db: Session = Depends(get_db)):
    if not settings.setup_token or payload.setup_token != settings.setup_token:
        raise HTTPException(status_code=403, detail="Token de setup inválido")

    try:
        user = db.query(User).filter(User.email == payload.email).first()
        if user:
            user.name = payload.name
            user.password_hash = hash_password(payload.password)
            user.role = "admin"
            user.is_active = True
        else:
            user = User(
                name=payload.name,
                email=payload.email,
                password_hash=hash_password(payload.password),
                role="admin",
                is_active=True,
            )
            db.add(user)
            db.flush()

        if not db.query(Category).filter(Category.scope == "company").first():
            db.add(Category(name="Geral", icon="chat", scope="company"))

        db.commit()
        db.refresh(user)
        return user
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}") from exc
