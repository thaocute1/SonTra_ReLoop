from django.test import SimpleTestCase
from .serializers.auth_serializers import RegisterSerializer, UserProfileUpdateSerializer


class PhoneValidationTests(SimpleTestCase):
    def test_registration_accepts_only_ten_digits_starting_with_zero(self):
        for phone in ['0901234567', '090123456', '09012345678', '1901234567', '+84901234567', '090abc4567']:
            serializer = RegisterSerializer(data={
                'name': 'User', 'email': 'user@example.com', 'password': 'password', 'phone': phone,
            })
            self.assertEqual(serializer.is_valid(), phone == '0901234567', serializer.errors)

    def test_health_contact_uses_same_phone_rule(self):
        for phone in ['0901234567', '090123456', '1901234567', '09012345678']:
            serializer = UserProfileUpdateSerializer(data={'emergency_contact_phone': phone})
            self.assertEqual(serializer.is_valid(), phone == '0901234567', serializer.errors)
