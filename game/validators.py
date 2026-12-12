import re
from django.core.exceptions import ValidationError
from django.core.validators import validate_email

NAME_RE = re.compile(r"^[\w .'-]{2,30}$", re.UNICODE)
ROOM_RE = re.compile(r"^[A-Z0-9]{6}$")
CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
LINK_RE = re.compile(r"(?:https?://|www\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:/\S*)?)", re.IGNORECASE)

def clean_player_name(value):
    value = str(value or '').strip()
    if not NAME_RE.fullmatch(value):
        raise ValidationError('Use 2–30 characters: letters, numbers, spaces, dots, apostrophes or hyphens.')
    return value

def clean_email(value):
    value = str(value or '').strip().lower()
    if len(value) > 254:
        raise ValidationError('Email address is too long.')
    validate_email(value)
    return value

def clean_room_code(value):
    value = str(value or '').strip().upper()
    if not ROOM_RE.fullmatch(value):
        raise ValidationError('Room code must contain exactly 6 letters or numbers.')
    return value

def clean_chat_message(value):
    value = str(value or '').strip()
    if not value:
        raise ValidationError('Message cannot be empty.')
    if len(value) > 240:
        raise ValidationError('Message must be 240 characters or fewer.')
    if CONTROL_RE.search(value):
        raise ValidationError('Message contains unsupported control characters.')
    if LINK_RE.search(value):
        raise ValidationError('Links are not allowed in game chat.')
    return value
