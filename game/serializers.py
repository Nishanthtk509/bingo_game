from rest_framework import serializers
from .models import Room


class RoomSerializer(serializers.ModelSerializer):
    players_count = serializers.SerializerMethodField()

    class Meta:
        model = Room
        fields = ('code', 'player1', 'player2', 'players_count', 'status', 'current_turn',
                  'player1_grid', 'player2_grid', 'marked_numbers', 'winner', 'created_at')

    def get_players_count(self, obj):
        return int(bool(obj.player1)) + int(bool(obj.player2))
