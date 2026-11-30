from io import BytesIO
from uuid import uuid4

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError


def save_avatar(upload):
    if upload.size > 5 * 1024 * 1024:
        raise ValidationError({'avatar': 'Ảnh phải nhỏ hơn hoặc bằng 5 MB.'})
    try:
        with Image.open(upload, formats=('JPEG', 'PNG', 'WEBP')) as source:
            if source.width * source.height > 24_000_000:
                raise ValidationError({'avatar': 'Ảnh có độ phân giải quá lớn.'})
            image = ImageOps.exif_transpose(source)
            image.thumbnail((512, 512))
            image = image.convert('RGB')
            image.info.clear()
            output = BytesIO()
            image.save(output, format='JPEG', quality=88)
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValidationError({'avatar': 'Hãy chọn ảnh JPG, PNG hoặc WebP hợp lệ.'}) from exc
    name = default_storage.save(f'avatars/{uuid4().hex}.jpg', ContentFile(output.getvalue()))
    return default_storage.url(name), name
