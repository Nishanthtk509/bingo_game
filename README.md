# Bingo Arena — Django REST + React

A two-player, turn-based Bingo game rebuilt with a React frontend, Django REST Framework APIs, and Django Channels WebSockets for live gameplay and chat.

## Stack

- Backend: Django 5.2, Django REST Framework, Django Channels
- Frontend: React, Vite, React Router, Lucide React
- Database: SQLite for local development (can be changed to PostgreSQL)
- Live updates: WebSockets through Django Channels

## Project structure

```text
bingo_game/
├── bingo_game/          # Django project settings, ASGI and URLs
├── game/                # Room model, REST API, serializers, Channels consumer
├── frontend/            # React + Vite application
├── manage.py
└── requirements.txt
```

## Run locally

### 1. Backend

Use Python 3.10+ (3.12 recommended).

```bash
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The API and WebSocket server run at `http://127.0.0.1:8000`.

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/ws` requests to Django.

## REST API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/rooms/create/` | Create a room and generate player 1's board |
| POST | `/api/rooms/join/` | Join an available room using its six-character code |
| GET | `/api/rooms/<code>/` | Get room status and game state |
| POST | `/api/rooms/<code>/rematch/` | Start a fresh round in the same room |

Example create request:

```json
{"player_name": "Alex"}
```

Example join request:

```json
{"room_code": "A1B2C3", "player_name": "Sam"}
```

## WebSocket

Connect to `/ws/bingo/<ROOM_CODE>/?player=player1` or `player=player2`.

Client messages:

```json
{"action": "mark_number", "number": 12}
{"action": "chat", "message": "Good luck!"}
{"action": "call_bingo"}
```

The server validates whose turn it is, prevents duplicate number selections, persists marked numbers, switches turns, and validates the five-line Bingo condition before accepting a winner.

## Important deployment notes

- `InMemoryChannelLayer` is suitable only for local development or a single-process demo. Use Redis (`channels_redis`) for a multi-worker or production deployment so WebSocket groups are shared between workers.
- Set a strong `DJANGO_SECRET_KEY`, `DEBUG=False`, and explicit `ALLOWED_HOSTS` before deployment.
- The starter version uses room/player identifiers rather than registered accounts. Add authentication and bind each WebSocket connection to a verified room seat before using it for a public production service.
- For production, configure PostgreSQL and serve the React `frontend/dist` build from a static host or reverse proxy.
