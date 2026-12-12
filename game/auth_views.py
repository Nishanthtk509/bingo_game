from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.decorators import throttle_classes
from .throttles import SignupRateThrottle, LoginRateThrottle
from .models import SiteSettings
from .validators import clean_player_name, clean_email

User = get_user_model()

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([SignupRateThrottle])
def signup(request):
    if not SiteSettings.load().allow_registration or SiteSettings.load().maintenance_mode:
        return Response({'detail': 'Registration is currently unavailable.'}, status=503)
    try:
        username = clean_player_name(request.data.get('username', ''))
        email = clean_email(request.data.get('email', ''))
    except ValidationError as exc:
        return Response({'detail': exc.messages[0]}, status=400)
    password = str(request.data.get('password', ''))
    if not password or len(password) > 128:
        return Response({'detail': 'Password is required and must be 128 characters or fewer.'}, status=400)
    if User.objects.filter(username__iexact=username).exists():
        return Response({'detail': 'That username is already taken.'}, status=400)
    if User.objects.filter(email__iexact=email).exists():
        return Response({'detail': 'An account with this email already exists.'}, status=400)
    try:
        validate_password(password)
    except ValidationError as exc:
        return Response({'detail': ' '.join(exc.messages)}, status=400)
    user = User.objects.create_user(username=username, email=email, password=password)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': {'username': user.username, 'email': user.email, 'is_staff': user.is_staff}}, status=status.HTTP_201_CREATED)

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def login(request):
    try:
        email = clean_email(request.data.get('email', ''))
    except ValidationError:
        return Response({'detail': 'Enter a valid email and password.'}, status=400)
    password = str(request.data.get('password', ''))
    if not password or len(password) > 128:
        return Response({'detail': 'Enter a valid email and password.'}, status=400)
    user_obj = User.objects.filter(email__iexact=email).first()
    user = authenticate(request, username=user_obj.username, password=password) if user_obj else None
    if not user:
        return Response({'detail': 'Invalid email or password.'}, status=400)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': {'username': user.username, 'email': user.email, 'is_staff': user.is_staff}})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response({'username': request.user.username, 'email': request.user.email, 'is_staff': request.user.is_staff})

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout(request):
    request.user.auth_token.delete()
    return Response({'detail': 'Logged out.'})
