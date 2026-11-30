from io import BytesIO
from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from rest_framework.exceptions import ValidationError

MAX_LOGO_BYTES = 2 * 1024 * 1024
VENDOR_LOGO_SUBDIR = 'vendor_logos'


def vendor_logo_storage():
    return FileSystemStorage(location=Path(settings.MEDIA_ROOT) / VENDOR_LOGO_SUBDIR)


def _detect_image_ext(header: bytes):
    if header.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'png'
    if header.startswith(b'\xff\xd8\xff'):
        return 'jpg'
    if header[:4] == b'RIFF' and header[8:12] == b'WEBP':
        return 'webp'
    return None


def save_vendor_logo(upload):
    """Validate, normalize (when Pillow is available), and store an uploaded vendor brand logo."""
    if upload.size > MAX_LOGO_BYTES:
        raise ValidationError('Ảnh logo phải nhỏ hơn hoặc bằng 2 MB.')

    try:
        from PIL import Image, ImageOps
    except ImportError:
        raw = upload.read()
        ext = _detect_image_ext(raw[:16])
        if not ext:
            raise ValidationError('Không đọc được ảnh logo. Hãy chọn ảnh JPG, PNG hoặc WebP.')
        filename = vendor_logo_storage().save(f'{uuid4()}.{ext}', ContentFile(raw))
        media_url = settings.MEDIA_URL.rstrip('/')
        return f'{media_url}/{VENDOR_LOGO_SUBDIR}/{filename}'

    try:
        with Image.open(upload, formats=('JPEG', 'PNG', 'WEBP')) as source:
            if source.width * source.height > 24_000_000:
                raise ValidationError('Ảnh logo có độ phân giải quá lớn. Vui lòng chọn ảnh nhỏ hơn.')
            image = ImageOps.exif_transpose(source)
            image.thumbnail((512, 512))
            has_alpha = image.mode in ('RGBA', 'LA') or (
                image.mode == 'P' and 'transparency' in image.info
            )
            image.info.clear()
            output = BytesIO()
            if has_alpha:
                image = image.convert('RGBA')
                image.save(output, format='PNG', optimize=True)
                ext = 'png'
            else:
                image = image.convert('RGB')
                image.save(output, format='JPEG', quality=88, optimize=True)
                ext = 'jpg'
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValidationError('Không đọc được ảnh logo. Hãy chọn ảnh JPG, PNG hoặc WebP.') from exc

    filename = vendor_logo_storage().save(f'{uuid4()}.{ext}', ContentFile(output.getvalue()))
    media_url = settings.MEDIA_URL.rstrip('/')
    return f'{media_url}/{VENDOR_LOGO_SUBDIR}/{filename}'


def delete_vendor_logo(logo_url):
    prefix = f"{settings.MEDIA_URL.rstrip('/')}/{VENDOR_LOGO_SUBDIR}/"
    if not logo_url or not logo_url.startswith(prefix):
        return
    filename = logo_url[len(prefix):]
    if filename:
        vendor_logo_storage().delete(filename)
