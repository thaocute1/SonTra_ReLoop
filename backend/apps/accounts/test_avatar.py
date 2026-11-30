from io import BytesIO
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from PIL import Image
from rest_framework.test import APIRequestFactory, force_authenticate

from .views.auth_views import UserProfileView
from .services.avatar_service import save_avatar
from rest_framework.exceptions import ValidationError


class AvatarTests(SimpleTestCase):
    @patch('apps.accounts.views.auth_views.UserProfileSerializer')
    def test_multipart_patch_persists_avatar_and_returns_profile(self, serializer):
        data = BytesIO()
        Image.new('RGB', (64, 64)).save(data, format='PNG')
        user = Mock(is_authenticated=True, raw_user_meta_data={})
        serializer.side_effect = lambda obj: Mock(data={'avatar_url': obj.avatar_url})
        request = APIRequestFactory().patch(
            '/api/v1/accounts/me/',
            {'avatar': SimpleUploadedFile('photo.png', data.getvalue(), content_type='image/png')},
            format='multipart',
        )
        force_authenticate(request, user=user)
        with TemporaryDirectory() as root, override_settings(MEDIA_ROOT=root):
            response = UserProfileView.as_view()(request)
            self.assertEqual(response.status_code, 200)
            user.save.assert_called_once()
            self.assertIn('avatars/', response.data['user']['avatar_url'])

    def test_uploaded_image_is_normalized_and_stored(self):
        data = BytesIO()
        Image.new('RGB', (1200, 600)).save(data, format='PNG')
        with TemporaryDirectory() as root, override_settings(MEDIA_ROOT=root):
            url, name = save_avatar(SimpleUploadedFile('photo.png', data.getvalue()))
            self.assertIn('avatars/', url)
            with Image.open(f'{root}/{name}') as image:
                self.assertEqual(image.size, (512, 256))
                self.assertEqual(image.format, 'JPEG')

    def test_rejects_non_image_and_oversized_uploads(self):
        for upload in [SimpleUploadedFile('bad.jpg', b'not an image'),
                       SimpleUploadedFile('large.jpg', b'x' * (5 * 1024 * 1024 + 1))]:
            with self.assertRaises(ValidationError):
                save_avatar(upload)

    def test_upload_requires_authentication(self):
        response = UserProfileView.as_view()(APIRequestFactory().patch('/api/v1/accounts/me/', {}))
        self.assertIn(response.status_code, (401, 403))
