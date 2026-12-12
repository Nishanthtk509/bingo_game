# Bingo Arena – Admin & Security Update

## Admin panel

The Django admin panel is available at `/admin/`.

Create the first administrator from the project root:

```bash
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Open `http://127.0.0.1:8000/admin/` and sign in with the superuser credentials.

The control center includes:

- **Users and Groups:** manage player accounts, permissions, staff access and account status.
- **Rooms:** search/filter rooms, inspect match status and mark rooms finished.
- **Game settings:** enable/disable registration, room creation, chat and voice; enable maintenance mode; configure the maximum chat length.

Only Django staff/superusers can access the management panel. The player hub displays the Admin panel link to staff accounts.

## Validation and abuse protection

- Player names: 2–30 characters; letters, numbers, spaces, `_`, `.`, apostrophes and hyphens.
- Email: Django email validation, normalized lowercase and maximum 254 characters.
- Password: Django's configured password validators and a 128-character request limit.
- Room code: exactly six uppercase alphanumeric characters.
- Chat: trimmed, non-empty, control-character filtered and limited by the admin setting (maximum 240).
- WebSocket chat: six messages per player connection in a rolling ten-second window.
- WebSocket payload: 64 KB maximum; voice signaling payload capped at 20 KB.
- REST API: global anonymous and authenticated request throttling.
- React input checks improve feedback; the Django API and WebSocket consumer independently enforce validation.

## Important deployment steps

1. Install dependencies: `pip install -r requirements.txt`.
2. Run migrations: `python manage.py migrate`.
3. Create a superuser: `python manage.py createsuperuser`.
4. Set a strong `DJANGO_SECRET_KEY`, `DEBUG=False`, and explicit `ALLOWED_HOSTS` in production.
5. Serve the admin static files with your production static-file setup (`python manage.py collectstatic`).
6. Use Redis as the Channels layer for multi-process production deployments; the included in-memory channel layer is suitable only for local development/single-process testing.
