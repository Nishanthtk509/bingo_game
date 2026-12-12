# Security, project structure and environment setup

## Frontend structure

- `frontend/src/pages/` contains route-level pages (Home, AuthPage, RoomSetup, GameRoom).
- `frontend/src/components/` contains reusable UI components (Brand).
- `frontend/src/lib/` contains shared API and game helpers.

## SQL injection protection

The Django backend uses Django ORM querysets (`filter`, `get`, `create`, `select_for_update`) rather than string-built SQL. ORM values are parameterized by Django's database layer. Do not add raw SQL by concatenating user input. If raw SQL is ever required, use Django cursor placeholders and parameters.

## Chat spam and link protection

Chat messages are validated on the WebSocket server. Empty messages, control characters, oversized messages, URL/domain patterns and rapid-fire messages are rejected. Signup, login and room creation/join/rematch endpoints also have scoped API rate limits, and WebSocket connections validate the browser Origin against configured CORS origins. React renders chat text as text nodes (not HTML). The browser-side check is only for user feedback; the backend remains authoritative.

## Frontend environment

`frontend/.env` contains the local API and WebSocket base URLs. Copy `frontend/.env.example` and update these values for deployment. Vite environment variables are bundled at build time, so rebuild the frontend after changing them. Never put secrets in variables prefixed with `VITE_`.

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_WS_BASE_URL=ws://127.0.0.1:8000
```

Production should use HTTPS/WSS, e.g. `https://api.example.com` and `wss://api.example.com`.

## Backend environment

Copy root `.env.example` to `.env`, set a strong `DJANGO_SECRET_KEY`, and configure `DEBUG=False`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` for production. Keep `.env` private; it is ignored by Git.

Install and run:

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

## Important

SQL injection is mitigated by parameterized ORM queries, not by attempting to blacklist SQL words. Do not reject ordinary user text just because it contains words such as `SELECT`; use strict validation for each field and ORM parameterization for database access. Configure Redis and a shared Channels layer for multi-process production WebSockets.
