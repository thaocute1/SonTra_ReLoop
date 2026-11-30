from django.db import models
from django.contrib.auth.hashers import make_password, check_password

class Users(models.Model):
    id = models.BigAutoField(primary_key=True)
    auth_id = models.UUIDField(unique=True, blank=True, null=True)
    name = models.CharField(max_length=255)
    email = models.CharField(max_length=255, blank=True, null=True)
    password_hash = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, unique=True, blank=True, null=True)
    phone_verified_at = models.DateTimeField(blank=True, null=True)
    avatar_url = models.TextField(blank=True, null=True)
    date_of_birth = models.DateField(blank=True, null=True)
    height_cm = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    weight_kg = models.DecimalField(max_digits=6, decimal_places=2, blank=True, null=True)
    fitness_level = models.CharField(max_length=20, blank=True, null=True)
    qr_token = models.CharField(max_length=255, unique=True, blank=True, null=True)
    total_eco_points = models.IntegerField(default=0)
    role = models.CharField(max_length=50, default='customer')
    status = models.CharField(max_length=50, default='active')
    raw_user_meta_data = models.JSONField(blank=True, null=True, default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'users'

    def __str__(self):
        return f"{self.name} ({self.role})"

    def set_password(self, raw_password):
        """Hashes and sets the password for the user."""
        self.password_hash = make_password(raw_password)

    def check_password(self, raw_password):
        """Verifies the raw password against the stored password_hash."""
        if not self.password_hash:
            return False
        return check_password(raw_password, self.password_hash)

    @property
    def is_authenticated(self):
        return True

    @property
    def is_active(self):
        return self.status != 'banned' and self.deleted_at is None


class Staffs(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(Users, models.DO_NOTHING)
    employee_code = models.CharField(max_length=50, unique=True)
    department = models.CharField(max_length=100)
    position = models.CharField(max_length=100, blank=True, null=True)
    permissions = models.JSONField(default=list)
    created_by_admin = models.ForeignKey(Users, models.DO_NOTHING, related_name='created_staffs')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = False
        db_table = 'staffs'

    def __str__(self):
        return f"{self.employee_code} - {self.department}"
