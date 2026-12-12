from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin
from django.utils.html import format_html
from .models import Room, SiteSettings

admin.site.site_header = 'Bingo Arena Control Center'
admin.site.site_title = 'Bingo Arena Admin'
admin.site.index_title = 'Platform management'

@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ('code', 'player1', 'player2', 'status_badge', 'current_turn', 'winner', 'created_at')
    search_fields = ('code', 'player1', 'player2')
    list_filter = ('status', 'created_at')
    readonly_fields = ('code', 'created_at')
    ordering = ('-created_at',)
    actions = ('mark_finished',)

    @admin.display(description='Game status')
    def status_badge(self, obj):
        return format_html('<span style="padding:4px 10px;border-radius:20px;background:{};color:white;font-weight:700">{}</span>', {'waiting':'#d97706','playing':'#059669','finished':'#64748b'}.get(obj.status, '#64748b'), obj.get_status_display())

    def save_model(self, request, obj, form, change):
        obj.full_clean()
        super().save_model(request, obj, form, change)

    @admin.action(description='Mark selected rooms as finished')
    def mark_finished(self, request, queryset):
        queryset.update(status=Room.FINISHED)

User = get_user_model()
try:
    admin.site.unregister(User)
except admin.sites.NotRegistered:
    pass
admin.site.register(User, UserAdmin)

@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    fieldsets = (
        ('Platform availability', {'fields': ('maintenance_mode', 'allow_registration', 'allow_new_rooms')}),
        ('Game features', {'fields': ('allow_chat', 'allow_voice', 'max_chat_length')}),
        ('Audit', {'fields': ('updated_at',)}),
    )
    readonly_fields = ('updated_at',)

    def has_add_permission(self, request):
        return not SiteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
