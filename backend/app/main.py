from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import inspect, text
from app.api.routes import router
from app.auth.security import hash_password, verify_password
from app.core.config import settings
from app.database.session import Base, SessionLocal, engine
from app.models.entities import Category, Magazine, QuickMessage, User

PANEL_DIR = Path(__file__).resolve().parents[2] / "panel"
cors_origins = [item.strip() for item in settings.cors_origins.split(",") if item.strip()]
db_startup_error: str | None = None

app = FastAPI(title=settings.app_name)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
if PANEL_DIR.exists():
    app.mount("/panel", StaticFiles(directory=PANEL_DIR, html=True), name="panel")


@app.on_event("startup")
def startup():
    global db_startup_error
    try:
        Base.metadata.create_all(bind=engine)
        ensure_runtime_schema()
        ensure_message_magazine_column()
        ensure_bootstrap_admin()
        seed_magazines_from_existing_messages()
        link_messages_to_magazines()
        db_startup_error = None
    except SQLAlchemyError as exc:
        db_startup_error = str(exc)
        print(f"Database startup failed: {db_startup_error}")
    except Exception as exc:
        db_startup_error = f"{type(exc).__name__}: {exc}"
        print(f"Application startup failed: {db_startup_error}")


def ensure_message_magazine_column():
    """create_all não adiciona colunas em tabelas que já existem: adiciona magazine_id se faltar."""
    columns = {column["name"] for column in inspect(engine).get_columns(QuickMessage.__tablename__)}
    if "send_mode" not in columns:
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE {QuickMessage.__tablename__} ADD COLUMN send_mode VARCHAR(20)"))
        print("Added send_mode column to quick messages")
    if "magazine_id" in columns:
        return
    with engine.begin() as conn:
        conn.execute(text(f"ALTER TABLE {QuickMessage.__tablename__} ADD COLUMN magazine_id INTEGER"))
        conn.execute(text(
            f"CREATE INDEX IF NOT EXISTS ix_{QuickMessage.__tablename__}_magazine_id "
            f"ON {QuickMessage.__tablename__} (magazine_id)"
        ))
    print("Added magazine_id column to quick messages")


def link_messages_to_magazines():
    """Liga à revista as mensagens que ainda não têm revista, pelo prefixo do título ("Revista - título")."""
    db = SessionLocal()
    try:
        magazines = {row.key: row.id for row in db.query(Magazine).filter(Magazine.is_active.is_(True)).all()}
        if not magazines:
            return
        rows = db.query(QuickMessage).filter(QuickMessage.magazine_id.is_(None), QuickMessage.is_active.is_(True)).all()
        linked = 0
        for row in rows:
            prefix = extract_magazine_prefix(row.title)
            magazine_id = magazines.get(normalize_key(prefix)) if prefix else None
            if magazine_id:
                row.magazine_id = magazine_id
                linked += 1
        if linked:
            db.commit()
            print(f"Linked {linked} messages to their magazines")
    finally:
        db.close()


LEGACY_DEFAULT_PASSWORD = "123456"


def ensure_bootstrap_admin():
    """Garante a categoria padrão e um admin inicial, sem nunca deixar a senha padrão antiga ativa.

    - Se ainda não existe nenhum admin, cria o admin inicial com BOOTSTRAP_ADMIN_PASSWORD (ou SETUP_TOKEN).
    - Se BOOTSTRAP_ADMIN_PASSWORD estiver definida, ela vale como senha do admin inicial (recuperação de acesso).
    - A conta inicial que ainda usa a senha antiga "123456" é desativada quando existe outro admin ativo.
    """
    db = SessionLocal()
    try:
        if not db.query(Category).filter(Category.scope == "company").first():
            db.add(Category(name="Geral", icon="chat", scope="company"))

        explicit_password = settings.bootstrap_admin_password
        admin = db.query(User).filter(User.email == settings.bootstrap_admin_email).first()
        has_admin = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).first() is not None

        if explicit_password:
            if admin:
                admin.password_hash = hash_password(explicit_password)
                admin.role = "admin"
                admin.is_active = True
            else:
                db.add(User(
                    name=settings.bootstrap_admin_name,
                    email=settings.bootstrap_admin_email,
                    password_hash=hash_password(explicit_password),
                    role="admin",
                    is_active=True,
                ))
            print(f"Bootstrap admin password set from BOOTSTRAP_ADMIN_PASSWORD: {settings.bootstrap_admin_email}")
        elif not has_admin and settings.setup_token and not admin:
            db.add(User(
                name=settings.bootstrap_admin_name,
                email=settings.bootstrap_admin_email,
                password_hash=hash_password(settings.setup_token),
                role="admin",
                is_active=True,
            ))
            print(f"Bootstrap admin created with SETUP_TOKEN: {settings.bootstrap_admin_email}")

        if (
            admin
            and admin.is_active
            and explicit_password != LEGACY_DEFAULT_PASSWORD
            and verify_password(LEGACY_DEFAULT_PASSWORD, admin.password_hash)
        ):
            other_admin = db.query(User).filter(
                User.role == "admin", User.is_active.is_(True), User.id != admin.id
            ).first()
            if other_admin:
                admin.is_active = False
                print(f"Deactivated {admin.email}: it still used the old default password")
            else:
                print(f"WARNING: {admin.email} still uses the old default password and is the only admin")

        db.commit()
    finally:
        db.close()


def ensure_runtime_schema():
    columns = {column["name"] for column in inspect(engine).get_columns("future_crm_quick_messages")}
    if "channel" not in columns:
        with engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE future_crm_quick_messages "
                "ADD COLUMN channel VARCHAR(20) NOT NULL DEFAULT 'crm'"
            ))


def seed_magazines_from_existing_messages():
    db = SessionLocal()
    try:
        if db.query(Magazine).first():
            return

        names: dict[str, str] = {}
        rows = db.query(QuickMessage.title).filter(QuickMessage.is_active.is_(True)).all()
        for (title,) in rows:
            prefix = extract_magazine_prefix(title)
            if not prefix:
                continue
            key = normalize_key(prefix)
            if key and key not in names:
                names[key] = prefix

        for key, name in sorted(names.items(), key=lambda item: item[1].lower()):
            db.add(Magazine(key=key, name=name))

        if names:
            db.commit()
            print(f"Seeded {len(names)} magazines from existing messages")
    finally:
        db.close()


def extract_magazine_prefix(title: str | None) -> str | None:
    value = str(title or "").strip()
    if " - " not in value:
        return None
    prefix = value.split(" - ", 1)[0].strip()
    if len(prefix) < 2 or len(prefix) > 120:
        return None
    return prefix


def normalize_key(value: str) -> str:
    normalized = "".join(ch.lower() if ch.isalnum() else "-" for ch in value.strip())
    while "--" in normalized:
        normalized = normalized.replace("--", "-")
    return normalized.strip("-")


@app.get("/health")
def health():
    return {"status": "ok", "database_ready": db_startup_error is None}


@app.get("/health/db")
def health_db():
    if db_startup_error:
        return {"status": "error", "detail": db_startup_error}
    with engine.connect() as conn:
        conn.execute(text("select 1"))
    return {"status": "ok"}
