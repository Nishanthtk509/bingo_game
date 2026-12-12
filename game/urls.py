from django.urls import path
from . import api_views, auth_views

urlpatterns = [
    path('api/auth/signup/', auth_views.signup, name='api_signup'),
    path('api/auth/login/', auth_views.login, name='api_login'),
    path('api/auth/me/', auth_views.me, name='api_me'),
    path('api/auth/logout/', auth_views.logout, name='api_logout'),
    path('api/rooms/create/', api_views.create_room, name='api_create_room'),
    path('api/rooms/join/', api_views.join_room, name='api_join_room'),
    path('api/rooms/<str:code>/', api_views.room_detail, name='api_room_detail'),
    path('api/rooms/<str:code>/rematch/', api_views.rematch, name='api_rematch'),
]
