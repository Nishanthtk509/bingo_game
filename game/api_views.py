import random
import string
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.decorators import throttle_classes
from .throttles import RoomActionRateThrottle
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import Room, SiteSettings
from .validators import clean_player_name, clean_room_code
from django.core.exceptions import ValidationError
from .serializers import RoomSerializer


def make_grid():
    numbers = list(range(1, 26))
    random.shuffle(numbers)
    return [numbers[i:i + 5] for i in range(0, 25, 5)]


def new_code():
    while True:
        code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        if not Room.objects.filter(code=code).exists():
            return code


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([RoomActionRateThrottle])
def create_room(request):
    config = SiteSettings.load()
    if config.maintenance_mode or not config.allow_new_rooms:
        return Response({'detail': 'Creating rooms is temporarily unavailable.'}, status=503)
    try:
        player_name = clean_player_name(request.data.get('player_name', ''))
    except ValidationError as exc:
        return Response({'detail': exc.messages[0]}, status=400)
    room = Room.objects.create(
        code=new_code(), player1=player_name, player1_grid=make_grid(), status=Room.WAITING
    )
    return Response({'room': RoomSerializer(room).data, 'player': 'player1'}, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([RoomActionRateThrottle])
def join_room(request):
    try:
        code = clean_room_code(request.data.get('room_code', ''))
        player_name = clean_player_name(request.data.get('player_name', ''))
    except ValidationError as exc:
        return Response({'detail': exc.messages[0]}, status=400)
    if SiteSettings.load().maintenance_mode:
        return Response({'detail': 'The game is temporarily unavailable.'}, status=503)
    with transaction.atomic():
        room = get_object_or_404(Room.objects.select_for_update(), code=code)
        if room.status != Room.WAITING or room.player2:
            return Response({'detail': 'This room is already full or the game has started.'}, status=status.HTTP_409_CONFLICT)
        room.player2 = player_name
        room.player2_grid = make_grid()
        room.current_turn = random.choice(['player1', 'player2'])
        room.status = Room.PLAYING
        room.save(update_fields=['player2', 'player2_grid', 'current_turn', 'status'])
    return Response({'room': RoomSerializer(room).data, 'player': 'player2'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def room_detail(request, code):
    try:
        code = clean_room_code(code)
    except ValidationError as exc:
        return Response({'detail': exc.messages[0]}, status=400)
    room = get_object_or_404(Room, code=code)
    return Response(RoomSerializer(room).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([RoomActionRateThrottle])
def rematch(request, code):
    try:
        code = clean_room_code(code)
    except ValidationError as exc:
        return Response({'detail': exc.messages[0]}, status=400)
    room = get_object_or_404(Room, code=code)
    room.player1_grid = make_grid()
    room.player2_grid = make_grid()
    room.marked_numbers = []
    room.rematch_votes = []
    room.winner = None
    room.current_turn = random.choice(['player1', 'player2'])
    room.status = Room.PLAYING if room.player1 and room.player2 else Room.WAITING
    room.save()
    async_to_sync(get_channel_layer().group_send)(f'bingo_{room.code}', {'type': 'reset_event'})
    return Response(RoomSerializer(room).data)
