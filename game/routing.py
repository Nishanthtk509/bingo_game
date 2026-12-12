
from django.urls import re_path
from .consumers import BingoConsumer

websocket_urlpatterns = [
    re_path(
        r'ws/bingo/(?P<code>\w+)/$',
        BingoConsumer.as_asgi()
    ),
]
