import uuid
from django.db.models import Sum
from django.utils import timezone

from apps.challenging.models.challenge_models import Challenges
from apps.gamification.models.gamification_models import (
    Badges,
    Certificates,
    EcoTrashSubmissions,
)


class CertificateService:
    """Service for issuing, listing, and verifying electronic eco-certificates and badges."""

    @staticmethod
    def build_certificate_code(attempt_id):
        year = timezone.now().year
        return f"SRL-{year}-{int(attempt_id):06d}"

    @classmethod
    def issue_for_attempt(cls, attempt, customer=None):
        """
        Idempotently issues an electronic certificate for a completed ChallengeAttempt.
        """
        if not attempt or getattr(attempt, 'status', None) != 'completed':
            return None

        existing = Certificates.objects.filter(challenge_attempt=attempt).first()
        if existing:
            return existing

        user = customer or attempt.customer
        code = cls.build_certificate_code(attempt.id)
        if Certificates.objects.filter(certificate_code=code).exists():
            code = f"{code}-{uuid.uuid4().hex[:4].upper()}"

        verify_path = f"/verify/{code}"
        return Certificates.objects.create(
            challenge_attempt=attempt,
            customer=user,
            certificate_code=code,
            pdf_url=verify_path,
            qr_code_url=verify_path,
        )

    @staticmethod
    def get_user_certificates(user):
        certs = (
            Certificates.objects.filter(customer=user)
            .select_related(
                'challenge_attempt',
                'challenge_attempt__challenge',
                'challenge_attempt__challenge__tour',
            )
            .order_by('-issued_at')
        )
        results = []
        for cert in certs:
            attempt = cert.challenge_attempt
            challenge = attempt.challenge if attempt else None
            trash_agg = EcoTrashSubmissions.objects.filter(
                challenge_attempt=attempt,
                status='approved',
            ).aggregate(total=Sum('total_weight_kg'))
            trash_kg = float(trash_agg['total'] or 0)
            results.append({
                'id': cert.id,
                'certificate_code': cert.certificate_code,
                'pdf_url': cert.pdf_url,
                'qr_code_url': cert.qr_code_url,
                'issued_at': cert.issued_at.isoformat() if cert.issued_at else None,
                'issued_date': cert.issued_at.strftime('%d/%m/%Y') if cert.issued_at else '',
                'challenge_id': challenge.id if challenge else None,
                'challenge_title': challenge.title if challenge else 'Nhiệm vụ Xanh Sơn Trà',
                'mission_type': challenge.mission_type if challenge else '',
                'reward_points': challenge.reward_points if challenge else 0,
                'tour_title': challenge.tour.title if challenge and challenge.tour else None,
                'trash_kg': round(trash_kg, 2),
                'customer_name': user.name or user.email,
            })
        return results

    @staticmethod
    def verify_certificate(code):
        clean_code = (code or '').strip()
        if not clean_code:
            return None

        cert = (
            Certificates.objects.select_related(
                'customer',
                'challenge_attempt',
                'challenge_attempt__challenge',
                'challenge_attempt__challenge__tour',
            )
            .filter(certificate_code__iexact=clean_code)
            .first()
        )
        if not cert:
            return None

        attempt = cert.challenge_attempt
        challenge = attempt.challenge if attempt else None
        trash_agg = EcoTrashSubmissions.objects.filter(
            challenge_attempt=attempt,
            status='approved',
        ).aggregate(total=Sum('total_weight_kg'))
        trash_kg = float(trash_agg['total'] or 0)

        return {
            'is_valid': True,
            'certificate_code': cert.certificate_code,
            'issued_at': cert.issued_at.isoformat() if cert.issued_at else None,
            'issued_date': cert.issued_at.strftime('%d/%m/%Y') if cert.issued_at else '',
            'customer_name': cert.customer.name if cert.customer else '',
            'challenge_title': challenge.title if challenge else 'Nhiệm vụ Xanh Sơn Trà',
            'mission_type': challenge.mission_type if challenge else '',
            'reward_points': challenge.reward_points if challenge else 0,
            'tour_title': challenge.tour.title if challenge and challenge.tour else None,
            'trash_kg': round(trash_kg, 2),
        }

    @staticmethod
    def get_user_badges(user):
        earned_qs = (
            Badges.objects.filter(customer=user)
            .select_related('challenge')
            .order_by('-unlocked_at')
        )
        earned_by_challenge = {}
        results = []
        for badge in earned_qs:
            earned_by_challenge[badge.challenge_id] = badge
            results.append({
                'id': badge.id,
                'challenge_id': badge.challenge_id,
                'badge_name': badge.badge_name,
                'badge_icon_url': badge.badge_icon_url or '',
                'badge_description': badge.badge_description or '',
                'unlocked': True,
                'unlocked_at': badge.unlocked_at.isoformat() if badge.unlocked_at else None,
                'unlocked_date': badge.unlocked_at.strftime('%d/%m/%Y') if badge.unlocked_at else '',
            })

        locked_challenges = Challenges.objects.filter(
            is_active=True,
            deleted_at__isnull=True,
        ).exclude(id__in=list(earned_by_challenge.keys())).order_by('id')[:12]

        for ch in locked_challenges:
            if not ch.badge_name:
                continue
            results.append({
                'id': f"locked-{ch.id}",
                'challenge_id': ch.id,
                'badge_name': ch.badge_name,
                'badge_icon_url': ch.badge_icon_url or '',
                'badge_description': ch.badge_description or f"Hoàn thành nhiệm vụ: {ch.title}",
                'unlocked': False,
                'unlocked_at': None,
                'unlocked_date': '',
            })
        return results
