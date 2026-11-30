import json
from rest_framework.permissions import AllowAny
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from ..services.walking_route_service import walking_route


class WalkingRouteView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        raw = request.query_params.get('points', '')
        if len(raw) > 2500:
            raise ValidationError('Quá nhiều tọa độ.')
        try:
            points = json.loads(raw)
        except (ValueError, TypeError) as exc:
            raise ValidationError('Danh sách tọa độ không hợp lệ.') from exc
        return Response({'data': walking_route(points)})
