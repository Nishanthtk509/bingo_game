import random
import string
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from .validators import clean_player_name


def generate_unique_code(length=6):
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))


class Room(models.Model):
    WAITING = 'waiting'
    PLAYING = 'playing'
    FINISHED = 'finished'
    STATUS_CHOICES = [(WAITING, 'Waiting'), (PLAYING, 'Playing'), (FINISHED, 'Finished')]

    code = models.CharField(max_length=6, unique=True, default=generate_unique_code)
    player1 = models.CharField(max_length=50, blank=True, null=True)
    player2 = models.CharField(max_length=50, blank=True, null=True)
    player1_grid = models.JSONField(default=list)
    player2_grid = models.JSONField(default=list)
    current_turn = models.CharField(max_length=10, blank=True, null=True)
    marked_numbers = models.JSONField(default=list)
    rematch_votes = models.JSONField(default=list)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=WAITING)
    winner = models.CharField(max_length=10, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True, null=True)

    def clean(self):
        for field in ('player1', 'player2'):
            value = getattr(self, field)
            if value:
                setattr(self, field, clean_player_name(value))

    def __str__(self):
        return self.code


class SiteSettings(models.Model):
    allow_registration = models.BooleanField(default=True)
    allow_new_rooms = models.BooleanField(default=True)
    allow_chat = models.BooleanField(default=True)
    allow_voice = models.BooleanField(default=True)
    maintenance_mode = models.BooleanField(default=False)
    max_chat_length = models.PositiveSmallIntegerField(default=240, validators=[MinValueValidator(1), MaxValueValidator(240)])
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Game settings'
        verbose_name_plural = 'Game settings'

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        return None

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return 'Bingo Arena settings'
