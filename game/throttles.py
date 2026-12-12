from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class SignupRateThrottle(AnonRateThrottle):
    scope = 'signup'


class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'


class RoomActionRateThrottle(UserRateThrottle):
    scope = 'room_action'
