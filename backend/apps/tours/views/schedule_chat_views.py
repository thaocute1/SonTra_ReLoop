from rest_framework import permissions, serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Users
from django.db.models import OuterRef, Subquery, F
from ..models import TourSchedules
from ..services.guide_trip_service import GuideTripService

from ..models.schedule_chat import ScheduleChatMessage
from .field_views import active_paid_trip_items, authorize


class MessageInput(serializers.Serializer):
    content = serializers.CharField(max_length=2000)


class HistoryInput(serializers.Serializer):
    before = serializers.IntegerField(min_value=1, required=False)


class ScheduleChatListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        paid = active_paid_trip_items()
        if request.user.role == 'guide':
            schedules = TourSchedules.objects.filter(guide__user=request.user,
                id__in=paid.values('tour_schedule_id'))
            schedules = GuideTripService.visible_schedules(schedules)
        else:
            schedules = TourSchedules.objects.filter(id__in=paid.filter(
                order_vendor__order__customer=request.user).values('tour_schedule_id'))
        latest = ScheduleChatMessage.objects.filter(schedule_id=OuterRef('pk')).order_by('-id')
        schedules = schedules.select_related('tour').annotate(
            last_content=Subquery(latest.values('content')[:1]),
            last_message_at=Subquery(latest.values('created_at')[:1]),
        ).order_by(F('last_message_at').desc(nulls_last=True), '-departure_date', '-start_time', '-id')
        return Response({'data': [{
            'schedule_id': schedule.id, 'title': schedule.tour.title,
            'image_url': schedule.tour.cover_image_url,
            'departure_date': schedule.departure_date,
            'start_time': schedule.start_time, 'end_time': schedule.end_time,
            'status': schedule.status, 'last_message': schedule.last_content or '',
            'last_message_at': schedule.last_message_at,
        } for schedule in schedules]})


class ScheduleChatView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    page_size = 50

    def _room(self, user, schedule_id):
        schedule, guide = authorize(user, schedule_id)
        if guide and not active_paid_trip_items().filter(tour_schedule_id=schedule.id).exists():
            raise NotFound('Nhóm chat sẽ mở khi có khách thanh toán chuyến này.')
        return schedule

    def get(self, request, schedule_id):
        schedule = self._room(request.user, schedule_id)
        cursor = HistoryInput(data=request.query_params)
        cursor.is_valid(raise_exception=True)
        messages = ScheduleChatMessage.objects.filter(schedule_id=schedule.id)
        if 'before' in cursor.validated_data:
            messages = messages.filter(id__lt=cursor.validated_data['before'])
        page = list(messages.order_by('-id')[:self.page_size + 1])
        has_older = len(page) > self.page_size
        page = page[:self.page_size]
        senders = {user.id: user for user in Users.objects.filter(
            id__in={msg.sender_id for msg in page}, deleted_at__isnull=True,
        ).only('id', 'name', 'avatar_url', 'role')}

        def sender_profile(sender_id):
            user = senders.get(sender_id)
            return {
                'id': sender_id,
                'name': user.name if user and user.name else 'Thành viên',
                'avatar_url': user.avatar_url if user else None,
                'role': user.role if user else None,
            }
        return Response({'data': {
            'title': schedule.tour.title,
            'next_before': page[-1].id if has_older else None,
            'messages': [{
                'id': msg.id,
                'sender_name': sender_profile(msg.sender_id)['name'],
                'sender': sender_profile(msg.sender_id),
                'is_mine': msg.sender_id == request.user.id,
                'content': msg.content,
                'created_at': msg.created_at,
            } for msg in page],
        }})

    def post(self, request, schedule_id):
        schedule = self._room(request.user, schedule_id)
        if schedule.status == 'cancelled':
            raise PermissionDenied('Chuyến đã hủy nên không thể gửi tin nhắn.')
        message = MessageInput(data=request.data)
        message.is_valid(raise_exception=True)
        saved = ScheduleChatMessage.objects.create(
            schedule_id=schedule.id, sender_id=request.user.id, **message.validated_data,
        )
        return Response({'data': {'id': saved.id}}, status=status.HTTP_201_CREATED)
