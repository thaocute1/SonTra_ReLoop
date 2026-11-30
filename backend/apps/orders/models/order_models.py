from django.db import models
from apps.accounts.models import Users
from apps.vendors.models import Vendors, Guides
from apps.tours.models import Tours, Products

class Orders(models.Model):
    id = models.BigAutoField(primary_key=True)
    customer = models.ForeignKey(Users, models.DO_NOTHING)
    order_code = models.CharField(max_length=100, unique=True)
    grand_total = models.DecimalField(max_digits=12, decimal_places=2)
    payment_status = models.CharField(max_length=50, default='pending')
    expires_at = models.DateTimeField(blank=True, null=True)
    shipping_address = models.JSONField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = False
        db_table = 'orders'

    def __str__(self):
        return self.order_code


class OrderVendors(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DO_NOTHING)
    vendor = models.ForeignKey(Vendors, models.DO_NOTHING)
    guide = models.ForeignKey(Guides, models.DO_NOTHING, blank=True, null=True)
    scheduled_date = models.DateField(blank=True, null=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=50, default='waiting_payment')
    refund_status = models.CharField(max_length=50, default='none')
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    cancellation_reason = models.TextField(blank=True, null=True)
    refund_reason = models.TextField(blank=True, null=True)
    refund_requested_at = models.DateTimeField(blank=True, null=True)
    refunded_at = models.DateTimeField(blank=True, null=True)
    
    # Ghi nhận áp dụng voucher và giảm giá
    user_voucher = models.ForeignKey('UserVouchers', models.DO_NOTHING, blank=True, null=True)
    platform_user_voucher = models.ForeignKey(
        'UserVouchers',
        models.DO_NOTHING,
        related_name='platform_order_vendors',
        blank=True,
        null=True,
    )
    vendor_user_voucher = models.ForeignKey(
        'UserVouchers',
        models.DO_NOTHING,
        related_name='vendor_order_vendors',
        blank=True,
        null=True,
    )
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    price_vendor_net = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    platform_discount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    deposit_percent = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    deposit_amount = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = False
        db_table = 'order_vendors'


class OrderItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    order_vendor = models.ForeignKey(OrderVendors, models.DO_NOTHING)
    item_type = models.CharField(max_length=50)
    tour = models.ForeignKey(Tours, models.DO_NOTHING, blank=True, null=True)
    product = models.ForeignKey(Products, models.DO_NOTHING, blank=True, null=True)
    campaign_item = models.ForeignKey('flash_sales.CampaignItems', models.DO_NOTHING, blank=True, null=True)
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    price_at_sale_time = models.DecimalField(max_digits=12, decimal_places=2)
    
    # Tham chiếu chính xác chuyến đi (TourSchedule)
    tour_schedule = models.ForeignKey('tours.TourSchedules', models.DO_NOTHING, blank=True, null=True)
    pricing_snapshot = models.JSONField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = False
        db_table = 'order_items'


class Vouchers(models.Model):
    id = models.BigAutoField(primary_key=True)
    vendor = models.ForeignKey(Vendors, models.DO_NOTHING, blank=True, null=True)
    code = models.CharField(max_length=100, unique=True)
    title = models.CharField(max_length=255)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    discount_percent = models.IntegerField(blank=True, null=True)
    points_required = models.IntegerField(default=0)
    effective_from = models.DateTimeField()
    effective_to = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    
    # Các trường mở rộng phần thưởng & luồng duyệt theo phân hệ Nhiệm vụ xanh
    reward_type = models.CharField(max_length=50, default='discount')  # discount, gift, experience, donation
    description = models.TextField(blank=True, null=True)
    terms = models.TextField(blank=True, null=True)
    image_url = models.TextField(blank=True, null=True)
    quantity_total = models.IntegerField(blank=True, null=True)
    quantity_redeemed = models.IntegerField(default=0)
    per_user_limit = models.IntegerField(default=1)
    min_order_value = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    applicable_tour = models.ForeignKey(Tours, models.DO_NOTHING, blank=True, null=True)
    approval_status = models.CharField(max_length=50, default='approved')  # draft, pending_approval, approved, rejected
    rejection_reason = models.TextField(blank=True, null=True)
    approved_by_admin = models.ForeignKey(Users, models.DO_NOTHING, blank=True, null=True, related_name='approved_vouchers')
    approved_at = models.DateTimeField(blank=True, null=True)
    funding_source = models.CharField(max_length=30, default='platform')
    discount_type = models.CharField(max_length=20, default='fixed')
    max_discount = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    applicable_tour_types = models.JSONField(default=list)
    trigger = models.CharField(max_length=50, default='manual')
    valid_days = models.IntegerField(blank=True, null=True)
    total_budget = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    stackable_with_flash = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'vouchers'


class UserVouchers(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(Users, models.DO_NOTHING)
    voucher = models.ForeignKey(Vouchers, models.DO_NOTHING)
    gifted_by_user = models.ForeignKey(Users, models.DO_NOTHING, related_name='gifted_user_vouchers', blank=True, null=True)
    status = models.CharField(max_length=50, default='unused')
    acquired_at = models.DateTimeField(auto_now_add=True)
    used_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'user_vouchers'


class VoucherClaims(models.Model):
    id = models.BigAutoField(primary_key=True)
    voucher_code = models.CharField(max_length=100)
    user = models.ForeignKey(Users, models.DO_NOTHING)
    phone = models.CharField(max_length=30, blank=True, null=True)
    device_id = models.CharField(max_length=255, blank=True, null=True)
    claimed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'voucher_claims'
