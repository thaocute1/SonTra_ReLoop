from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..services.certificate_service import CertificateService


class MyBadgesView(APIView):
    """Protected API: Returns user's earned and available eco-badges."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        badges = CertificateService.get_user_badges(request.user)
        unlocked_count = sum(1 for b in badges if b.get('unlocked'))
        return Response({
            'count': len(badges),
            'unlocked_count': unlocked_count,
            'results': badges,
        }, status=status.HTTP_200_OK)


class MyCertificatesView(APIView):
    """Protected API: Returns user's issued electronic eco-certificates."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        certs = CertificateService.get_user_certificates(request.user)
        return Response({
            'count': len(certs),
            'results': certs,
        }, status=status.HTTP_200_OK)


class VerifyCertificateView(APIView):
    """Public API: Verifies an electronic certificate by its unique code."""
    permission_classes = [AllowAny]

    def get(self, request, code):
        data = CertificateService.verify_certificate(code)
        if not data:
            return Response(
                {'is_valid': False, 'error': 'Không tìm thấy chứng nhận điện tử với mã này.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(data, status=status.HTTP_200_OK)
