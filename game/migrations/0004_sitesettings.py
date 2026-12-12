from django.db import migrations, models
import django.core.validators


class Migration(migrations.Migration):
    dependencies = [('game', '0003_alter_room_code')]
    operations = [
        migrations.CreateModel(
            name='SiteSettings',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('allow_registration', models.BooleanField(default=True)),
                ('allow_new_rooms', models.BooleanField(default=True)),
                ('allow_chat', models.BooleanField(default=True)),
                ('allow_voice', models.BooleanField(default=True)),
                ('maintenance_mode', models.BooleanField(default=False)),
                ('max_chat_length', models.PositiveSmallIntegerField(default=240, validators=[django.core.validators.MinValueValidator(1), django.core.validators.MaxValueValidator(240)])),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'verbose_name': 'Game settings', 'verbose_name_plural': 'Game settings'},
        ),
    ]
