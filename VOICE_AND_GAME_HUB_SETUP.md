# Bingo Arena – Game Hub, Voice Chat & Notifications

## What's included
- Home page now acts as a game hub.
- Classic Bingo is playable.
- Tic Tac Toe, Chess, and Ludo are displayed as upcoming games (their game logic/routes are not implemented yet).
- Bingo room voice chat uses browser microphone access and WebRTC peer-to-peer audio.
- Django Channels relays WebRTC offers, answers, and ICE candidates.
- On-screen toast notifications appear for opponent joins, opponent moves, chat messages, game results, rematches, and errors.

## Run locally

### Backend
From the `bingo_game` directory:

```bash
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
daphne -b 127.0.0.1 -p 8000 bingo_game.asgi:application
```

### Frontend
Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal.

## Voice chat notes
- Both players must click **Start voice chat** and allow microphone access.
- Microphone access requires `localhost` or a secure HTTPS origin. For testing from another device on your LAN, use HTTPS; browsers generally block microphone access on plain HTTP LAN IP addresses.
- The included Google STUN server helps peers discover direct network paths. Some restrictive networks require a TURN server for reliable connectivity. Add your own TURN credentials to the `RTCPeerConnection` `iceServers` list for production.
- The included Django Channels `InMemoryChannelLayer` is suitable for a single ASGI process. For multiple workers/instances, configure Redis channel layers so signaling can reach both players.
- Voice audio is peer-to-peer; the Django server only relays WebRTC signaling messages.

## Adding another game
Create a dedicated frontend route and game component, then add the matching backend room/state/actions. The home page cards for Tic Tac Toe, Chess, and Ludo are currently presentation placeholders and are intentionally disabled.


## Updated game navigation and emoji chat
- The home page now contains only the game list.
- Selecting Classic Bingo opens `/games/bingo`, where players can create or join a room.
- Other game entries are shown as coming soon until their game modes are implemented.
- The chat includes quick emoji message buttons. Sending and receiving messages plays a short notification tone.

## Player accounts and emoji sound customization
- New `/login` and `/signup` screens use Django REST Framework token authentication.
- Sign-up creates a Django user account with username, email, and password. Password validation uses the configured Django validators.
- The game hub and room APIs require a valid token. The Bingo WebSocket also checks the token supplied in its connection query string.
- Run `python manage.py migrate` after updating so Django creates the `authtoken` tables.
- The chat's **Emoji sound settings** panel lets each player choose a generated sound style for each quick emoji, adjust volume, mute sounds, and preview a sound. These preferences are saved in that browser's local storage.
- The generated sounds use the Web Audio API; no external audio files are required.
