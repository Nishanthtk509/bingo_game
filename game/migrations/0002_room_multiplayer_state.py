from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('game', '0001_initial')]
    operations = [
        migrations.AddField(model_name='room', name='marked_numbers', field=models.JSONField(default=list)),
        migrations.AddField(model_name='room', name='status', field=models.CharField(choices=[('waiting', 'Waiting'), ('playing', 'Playing'), ('finished', 'Finished')], default='waiting', max_length=10)),
        migrations.AddField(model_name='room', name='winner', field=models.CharField(blank=True, max_length=10, null=True)),
        migrations.AddField(model_name='room', name='created_at', field=models.DateTimeField(auto_now_add=True, null=True)),
    ]
