
import json
import time
import re
from urllib.parse import parse_qs

from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

from django.apps import apps
from django.db import transaction


class BingoConsumer(AsyncWebsocketConsumer):

    async def connect(self):

        self.room_code = self.scope['url_route']['kwargs']['code'].upper()
        if not re.fullmatch(r'[A-Z0-9]{6}', self.room_code):
            await self.close(code=4400)
            return

        query = parse_qs(
            self.scope.get('query_string', b'').decode()
        )

        self.player = query.get('player', [''])[0]
        token_key = query.get('token', [''])[0]
        user = await self.get_token_user(token_key)

        self.room_group_name = f'bingo_{self.room_code}'
        self._chat_times = []

        room = await self.get_room_data()

        if not room or not user or self.player not in ('player1', 'player2'):
            await self.close(code=4404)
            return

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.accept()

        await self.send_state(room)

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'presence_event',
                'players_count': room['players_count'],
                'status': room['status'],
                'current_turn': room['current_turn']
            }
        )


    @database_sync_to_async
    def get_token_user(self, key):
        from rest_framework.authtoken.models import Token
        try:
            return Token.objects.select_related('user').get(key=key).user
        except Token.DoesNotExist:
            return None

    @database_sync_to_async
    def get_site_settings(self):
        from .models import SiteSettings
        settings = SiteSettings.load()
        return {'allow_chat': settings.allow_chat, 'allow_voice': settings.allow_voice, 'maintenance_mode': settings.maintenance_mode, 'max_chat_length': settings.max_chat_length}

    async def disconnect(self, close_code):

        if hasattr(self, 'room_group_name'):

            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )

            room = await self.get_room_data()

            if room:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'presence_event',
                        'players_count': room['players_count'],
                        'status': room['status'],
                        'current_turn': room['current_turn']
                    }
                )

    async def receive(self, text_data):

        if not isinstance(text_data, str) or len(text_data) > 65536:
            await self.close(code=4400)
            return

        try:
            data = json.loads(text_data)

            if not isinstance(data, dict):
                return

        except (TypeError, json.JSONDecodeError):
            return

        action = data.get('action')

        room = await self.get_room_data()

        if not room:
            return

        # CHAT
        if action == 'chat':
            config = await self.get_site_settings()
            if not config['allow_chat'] or config['maintenance_mode']:
                return
            now = time.monotonic()
            self._chat_times = [stamp for stamp in self._chat_times if now - stamp < 10]
            if len(self._chat_times) >= 6:
                await self.send(text_data=json.dumps({'action':'error','message':'Please slow down before sending another message.'}))
                return
            message = str(data.get('message', '')).strip()
            link_pattern = re.compile(r'(?:https?://|www\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:/\S*)?)', re.IGNORECASE)
            if (not message or len(message) > config['max_chat_length']
                    or re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', message)
                    or link_pattern.search(message)):
                await self.send(text_data=json.dumps({'action':'error','message':'Links and invalid text are not allowed in game chat.'}))
                return
            self._chat_times.append(now)

            if message:

                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'chat_event',
                        'player': self.player,
                        'player_name': (
                            room['player1']
                            if self.player == 'player1'
                            else room['player2']
                        ),
                        'message': message
                    }
                )

            return

        # VOICE READINESS: only start negotiation after both players enable microphones
        if action == 'voice_ready':
            config = await self.get_site_settings()
            if not config['allow_voice'] or config['maintenance_mode']:
                return
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'voice_ready_event',
                    'player': self.player,
                    'ready': bool(data.get('ready'))
                }
            )
            return

        # WEBRTC VOICE SIGNALING: relay offer / answer / ICE candidates
        if action == 'voice_signal':
            config = await self.get_site_settings()
            if not config['allow_voice'] or config['maintenance_mode']:
                return
            signal_type = data.get('signal_type')
            signal = data.get('signal')
            if signal_type not in ('offer', 'answer', 'ice') or not isinstance(signal, dict) or len(json.dumps(signal)) > 20000:
                return
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'voice_signal_event',
                    'player': self.player,
                    'signal_type': signal_type,
                    'signal': signal
                }
            )
            return

        # MARK NUMBER
        if action == 'mark_number':

            result = await self.mark_number(
                data.get('number')
            )

            if result.get('error'):

                await self.send(text_data=json.dumps({
                    'action': 'error',
                    'message': result['error']
                }))

                return

            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'mark_event',
                    'number': result['number'],
                    'player': self.player,
                    'current_turn': result['current_turn'],
                    'marked_numbers': result['marked_numbers']
                }
            )

            return

        # CALL BINGO
        if action == 'call_bingo':

            result = await self.finish_game()

            if result.get('error'):

                await self.send(text_data=json.dumps({
                    'action': 'error',
                    'message': result['error']
                }))

            else:

                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'result_event',
                        'winner': self.player,
                        'winner_name': result['winner_name']
                    }
                )

    # ROOM STATE

    async def send_state(self, room):

        await self.send(text_data=json.dumps({
            'action': 'room_state',
            'status': room['status'],
            'current_turn': room['current_turn'],
            'marked_numbers': room['marked_numbers'],
            'players_count': room['players_count'],
            'winner': room['winner']
        }))

    # MARK EVENT

    async def mark_event(self, event):

        await self.send(text_data=json.dumps({
            'action': 'mark_number',
            'number': event['number'],
            'player': event['player'],
            'current_turn': event['current_turn'],
            'marked_numbers': event['marked_numbers']
        }))

    # CHAT EVENT

    async def chat_event(self, event):

        await self.send(text_data=json.dumps({
            'action': 'chat',
            'player': event['player'],
            'player_name': event['player_name'],
            'message': event['message']
        }))

    # BINGO RESULT

    async def result_event(self, event):

        await self.send(text_data=json.dumps({
            'action': 'bingo_result',
            'winner': event['winner'],
            'winner_name': event['winner_name']
        }))

    # VOICE READINESS EVENT

    async def voice_ready_event(self, event):
        await self.send(text_data=json.dumps({
            'action': 'voice_ready',
            'player': event['player'],
            'ready': event['ready']
        }))

    # WEBRTC VOICE SIGNAL EVENT

    async def voice_signal_event(self, event):
        await self.send(text_data=json.dumps({
            'action': 'voice_signal',
            'player': event['player'],
            'signal_type': event['signal_type'],
            'signal': event['signal']
        }))

    # RESET EVENT

    async def reset_event(self, event):

        await self.send(text_data=json.dumps({
            'action': 'reset_game'
        }))

    # PLAYER PRESENCE

    async def presence_event(self, event):

        await self.send(text_data=json.dumps({
            'action': 'players_count',
            'count': event['players_count'],
            'status': event.get('status'),
            'current_turn': event.get('current_turn')
        }))

    # DATABASE: GET ROOM

    @database_sync_to_async
    def get_room_data(self):

        Room = apps.get_model('game', 'Room')

        room = Room.objects.filter(
            code=self.room_code
        ).first()

        if not room:
            return None

        return {
            'code': room.code,
            'player1': room.player1,
            'player2': room.player2,
            'player1_grid': room.player1_grid,
            'player2_grid': room.player2_grid,
            'marked_numbers': room.marked_numbers or [],
            'current_turn': room.current_turn,
            'status': room.status,
            'winner': room.winner,
            'players_count': (
                int(bool(room.player1)) +
                int(bool(room.player2))
            )
        }

    # DATABASE: MARK NUMBER

    @database_sync_to_async
    def mark_number(self, number):

        Room = apps.get_model('game', 'Room')

        try:
            number = int(number)
        except (TypeError, ValueError):
            return {'error': 'Invalid number.'}

        with transaction.atomic():

            room = Room.objects.select_for_update().filter(
                code=self.room_code
            ).first()

            if not room:
                return {'error': 'Room not found.'}

            if room.status != Room.PLAYING:
                return {'error': 'The game has not started.'}

            if room.current_turn != self.player:
                return {'error': 'It is not your turn.'}

            if not 1 <= number <= 25:
                return {'error': 'Invalid number.'}

            if number in room.marked_numbers:
                return {'error': 'Number already marked.'}

            room.marked_numbers.append(number)

            room.current_turn = (
                'player2'
                if self.player == 'player1'
                else 'player1'
            )

            room.save(update_fields=[
                'marked_numbers',
                'current_turn'
            ])

            return {
                'number': number,
                'current_turn': room.current_turn,
                'marked_numbers': room.marked_numbers
            }

    # DATABASE: FINISH GAME

    @database_sync_to_async
    def finish_game(self):

        Room = apps.get_model('game', 'Room')

        with transaction.atomic():

            room = Room.objects.select_for_update().filter(
                code=self.room_code
            ).first()

            if not room:
                return {'error': 'Room not found.'}

            if room.status != Room.PLAYING:
                return {
                    'error': 'This game is already finished.'
                }

            grid = (
                room.player1_grid
                if self.player == 'player1'
                else room.player2_grid
            )

            marked = set(room.marked_numbers)

            lines = sum(
                all(number in marked for number in row)
                for row in grid
            )

            lines += sum(
                all(
                    grid[row][column] in marked
                    for row in range(5)
                )
                for column in range(5)
            )

            lines += int(
                all(
                    grid[i][i] in marked
                    for i in range(5)
                )
            )

            lines += int(
                all(
                    grid[i][4-i] in marked
                    for i in range(5)
                )
            )

            if lines < 5:
                return {
                    'error': 'Complete five lines before calling Bingo.'
                }

            room.winner = self.player
            room.status = Room.FINISHED

            room.save(update_fields=[
                'winner',
                'status'
            ])

            winner_name = (
                room.player1
                if self.player == 'player1'
                else room.player2
            )

            return {
                'winner_name': winner_name
            }
