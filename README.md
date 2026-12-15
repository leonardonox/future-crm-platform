# Future CRM Platform

Sistema interno para mensagens rápidas no GoHighLevel com extensão Chrome + API FastAPI + PostgreSQL.

## Como rodar localmente

### 1. Instalar Docker Desktop
No Windows, instale o Docker Desktop e abra ele antes de continuar.

### 2. Subir API e banco
Na pasta do projeto:

```bash
docker compose up -d
```

A API ficará em:

```text
http://localhost:8000
```

Documentação da API:

```text
http://localhost:8000/docs
```

Painel administrativo:

```text
http://localhost:8000/panel/
```

### 3. Criar usuário inicial
Acesse no navegador:

```text
http://localhost:8000/api/setup/dev
```

Login inicial:

```text
admin@futurecrm.com
123456
```

### 4. Instalar extensão
1. Abra `chrome://extensions/`.
2. Ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `extension`.
5. Abra o GHL.
6. Clique no botão **⚡ Future**.
7. Use a API `http://localhost:8000/api`.
8. Entre com o login inicial.

## Estrutura

```text
backend/     API FastAPI
extension/   Extensão Chrome Manifest V3
panel/       Painel administrativo
docs/        Documentação técnica
```

## Produção

Para usar na empresa, suba a API e o PostgreSQL no Render usando o `render.yaml` da raiz. Depois use a URL pública da API na tela de login da extensão.

### Acesso de administrador
- Não existe mais senha padrão. O login `admin@futurecrm.com / 123456` só vale no ambiente local (`ENV=dev`).
- Em produção, se essa conta ainda tiver a senha antiga e houver outro admin ativo, ela é desativada automaticamente quando a API inicia.
- Para recuperar o acesso de admin, defina `BOOTSTRAP_ADMIN_PASSWORD` no Render e reinicie a API: a conta `admin@futurecrm.com` volta ativa com essa senha. Depois troque a senha pelo painel e apague a variável.

## Como a equipe usa a extensão
- **Revista em atendimento**: escolhida sozinha pelo nome da conta aberta no GHL. Se você trocar à mão, a extensão lembra a escolha para aquela conta.
- **Respostas por revista**: quem cadastra uma resposta numa revista deixa ela visível para toda a equipe que escolher essa revista. Só quem criou e os administradores podem editar ou excluir.
- **Inserir**: coloca o texto onde está o cursor do chat, sem apagar o que já foi escrito. Respostas com `{{nome}}`, `{{email}}` etc. mostram uma conferência antes de inserir.
- **Atalhos**: no campo do chat, digite `/` e o começo do título (ex.: `/orcid`) e aperte Enter. `Alt+K` abre a janela com o cursor na busca.
- **Word**: com uma revista escolhida, o cartão "Word" baixa todas as perguntas e respostas dela em `.docx`.

Guia completo:

```text
docs/EXTENSAO_EMPRESA.md
```
