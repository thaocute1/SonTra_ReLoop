from datetime import timedelta
from decimal import Decimal, InvalidOperation
import uuid

from django.db.models import Count, Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models.order_models import UserVouchers, Vouchers
from common.permissions import IsBQL
from ..services.voucher_campaign_service import ALL_REWARD_TYPES, VoucherCampaignService


def _serialize_admin_voucher(v, used_count=0, unused_count=0):
    return {
        'id': v.id,
        'code': v.code,
        'title': v.title,
        'reward_type': v.reward_type,
        'discount_percent': v.discount_percent,
        'discount_amount': float(v.discount_amount) if v.discount_amount is not None else None,
        'points_required': v.points_required or 0,
        'min_order_value': float(v.min_order_value) if v.min_order_value is not None else None,
        'quantity_total': v.quantity_total,
        'quantity_redeemed': v.quantity_redeemed or 0,
        'per_user_limit': v.per_user_limit,
        'effective_from': v.effective_from.isoformat() if v.effective_from else None,
        'effective_to': v.effective_to.isoformat() if v.effective_to else None,
        'is_active': bool(v.is_active),
        'approval_status': v.approval_status,
        'description': v.description or '',
        'terms': v.terms or '',
        'used_count': used_count,
        'unused_count': unused_count,
        'created_at': v.created_at.isoformat() if v.created_at else None,
    }


def _parse_dt(value, default):
    if not value:
        return default
    dt = parse_datetime(str(value))
    if dt is None:
        return default
    if timezone.is_naive(dt):
        return timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _parse_decimal(value):
    if value in (None, ''):
        return None
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return None


class AdminVoucherListCreateView(APIView):
    """
    GET / POST /api/v1/gamification/admin/vouchers/
    Quản lý danh sách và tạo mới voucher (đổi điểm, chào mừng người mới, giữ chân khách hàng).
    """
    permission_classes = [IsAuthenticated, IsBQL]

    def get(self, request):
        reward_type = (request.query_params.get('reward_type') or '').strip()
        qs = Vouchers.objects.filter(deleted_at__isnull=True).exclude(reward_type='donation')
        if reward_type:
            qs = qs.filter(reward_type=reward_type)
        vouchers = list(qs.order_by('-created_at', '-id'))

        stats = (
            UserVouchers.objects.filter(voucher_id__in=[v.id for v in vouchers])
            .values('voucher_id')
            .annotate(
                used_count=Count('id', filter=Q(status='used')),
                unused_count=Count('id', filter=Q(status='unused')),
            )
        )
        stats_map = {row['voucher_id']: row for row in stats}

        results = [
            _serialize_admin_voucher(
                v,
                used_count=stats_map.get(v.id, {}).get('used_count', 0),
                unused_count=stats_map.get(v.id, {}).get('unused_count', 0),
            )
            for v in vouchers
        ]
        return Response({'count': len(results), 'results': results}, status=status.HTTP_200_OK)

    def post(self, request):
        data = request.data
        title = str(data.get('title') or '').strip()
        if not title:
            return Response({'error': 'Vui lòng nhập tên voucher.'}, status=status.HTTP_400_BAD_REQUEST)

        reward_type = str(data.get('reward_type') or 'discount').strip()
        if reward_type not in ALL_REWARD_TYPES:
            return Response(
                {'error': f'reward_type phải thuộc {", ".join(ALL_REWARD_TYPES)}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        code = str(data.get('code') or '').strip().upper()
        if not code:
            prefix = {
                'welcome': 'WELCOME',
                'first_trip': 'NEXTTRIP',
                'winback': 'COMEBACK',
            }.get(reward_type, 'ECO')
            code = f"{prefix}-{uuid.uuid4().hex[:6].upper()}"

        if Vouchers.objects.filter(code=code).exists():
            return Response({'error': f'Mã voucher "{code}" đã tồn tại.'}, status=status.HTTP_400_BAD_REQUEST)

        discount_percent = data.get('discount_percent')
        discount_percent = int(discount_percent) if discount_percent not in (None, '') else None
        discount_amount = _parse_decimal(data.get('discount_amount'))
        if discount_percent is None and discount_amount is None and reward_type in ('discount', 'welcome', 'first_trip', 'winback'):
            return Response(
                {'error': 'Vui lòng nhập phần trăm giảm hoặc số tiền giảm.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        effective_from = _parse_dt(data.get('effective_from'), now - timedelta(minutes=1))
        effective_to = _parse_dt(data.get('effective_to'), now + timedelta(days=90))
        if effective_to <= effective_from:
            return Response({'error': 'Ngày kết thúc phải sau ngày bắt đầu.'}, status=status.HTTP_400_BAD_REQUEST)

        is_auto_trigger = reward_type in ('welcome', 'first_trip', 'winback')
        if is_auto_trigger:
            points_required = 0
        else:
            try:
                points_required = int(data.get('points_required') or 0)
            except (ValueError, TypeError):
                return Response(
                    {'error': 'Số RE-Points cần đổi phải là số nguyên hợp lệ.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if points_required <= 0:
                return Response(
                    {'error': 'Vui lòng nhập số RE-Points cần để đổi voucher (> 0).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        per_user_limit = max(1, int(data.get('per_user_limit') or 1))
        qty_raw = data.get('quantity_total')
        quantity_total = int(qty_raw) if qty_raw not in (None, '') else None

        voucher = Vouchers.objects.create(
            code=code,
            title=title,
            reward_type=reward_type,
            discount_percent=discount_percent,
            discount_amount=discount_amount,
            points_required=points_required,
            min_order_value=_parse_decimal(data.get('min_order_value')),
            quantity_total=quantity_total,
            per_user_limit=per_user_limit,
            effective_from=effective_from,
            effective_to=effective_to,
            is_active=bool(data.get('is_active', True)),
            approval_status='approved',
            approved_by_admin=request.user,
            approved_at=now,
            description=str(data.get('description') or '').strip(),
            terms=str(data.get('terms') or '').strip(),
        )
        return Response(
            {'success': True, 'voucher': _serialize_admin_voucher(voucher)},
            status=status.HTTP_201_CREATED,
        )


class AdminVoucherDetailView(APIView):
    """PATCH / DELETE /api/v1/gamification/admin/vouchers/<int:pk>/"""
    permission_classes = [IsAuthenticated, IsBQL]

    def patch(self, request, pk):
        voucher = Vouchers.objects.filter(id=pk, deleted_at__isnull=True).first()
        if not voucher:
            return Response({'error': 'Không tìm thấy voucher.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        update_fields = ['updated_at']
        if 'title' in data and str(data['title']).strip():
            voucher.title = str(data['title']).strip()
            update_fields.append('title')
        if 'is_active' in data:
            voucher.is_active = bool(data['is_active'])
            update_fields.append('is_active')
        if 'quantity_total' in data:
            voucher.quantity_total = int(data['quantity_total']) if data['quantity_total'] not in (None, '') else None
            update_fields.append('quantity_total')
        if 'effective_to' in data:
            parsed = _parse_dt(data['effective_to'], voucher.effective_to)
            voucher.effective_to = parsed
            update_fields.append('effective_to')
        if 'description' in data:
            voucher.description = str(data['description'] or '').strip()
            update_fields.append('description')
        if 'points_required' in data and voucher.reward_type not in ('welcome', 'first_trip', 'winback'):
            try:
                pts = int(data['points_required'])
            except (ValueError, TypeError):
                return Response({'error': 'Số RE-Points phải là số nguyên hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
            if pts <= 0:
                return Response({'error': 'Số RE-Points cần đổi phải lớn hơn 0.'}, status=status.HTTP_400_BAD_REQUEST)
            voucher.points_required = pts
            update_fields.append('points_required')

        voucher.save(update_fields=update_fields)
        return Response({'success': True, 'voucher': _serialize_admin_voucher(voucher)}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        voucher = Vouchers.objects.filter(id=pk, deleted_at__isnull=True).first()
        if not voucher:
            return Response({'error': 'Không tìm thấy voucher.'}, status=status.HTTP_404_NOT_FOUND)
        voucher.deleted_at = timezone.now()
        voucher.is_active = False
        voucher.save(update_fields=['deleted_at', 'is_active', 'updated_at'])
        return Response({'success': True}, status=status.HTTP_200_OK)


class AdminRunWinbackCampaignView(APIView):
    """POST /api/v1/gamification/admin/vouchers/run-winback/"""
    permission_classes = [IsAuthenticated, IsBQL]

    def post(self, request):
        inactive_days = int(request.data.get('inactive_days') or 60)
        summary = VoucherCampaignService.run_winback_campaign(inactive_days=inactive_days)
        return Response({'success': True, **summary}, status=status.HTTP_200_OK)
