import 'package:flutter/material.dart';
import '../../core/constants/app_config.dart';

class IdentityAvatar extends StatelessWidget {
  const IdentityAvatar({super.key, this.url, this.radius = 20});
  final String? url;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final value = url?.trim() ?? '';
    return ClipOval(
      child: SizedBox(
        width: radius * 2,
        height: radius * 2,
        child: value.isEmpty
            ? _fallback()
            : Image.network(
                Uri.parse(Appconfig.baseUrl).resolve(value).toString(),
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => _fallback(),
              ),
      ),
    );
  }

  Widget _fallback() => const ColoredBox(
        color: Color(0xFFE6EFEB),
        child:
            Center(child: Icon(Icons.person_outline, color: Color(0xFF4E7567))),
      );
}

String identityRole(dynamic role) =>
    const {
      'customer': 'Du khách',
      'guide': 'Hướng dẫn viên',
      'vendor_admin': 'Đơn vị tổ chức',
      'vendor': 'Đơn vị tổ chức',
      'staff': 'Nhân viên',
      'system_admin': 'Quản trị viên',
    }[role] ??
    'Thành viên';

Future<void> showIdentityDetails(
    BuildContext context, Map<String, dynamic> identity,
    {bool vendor = false}) {
  String value(String key) => '${identity[key] ?? ''}'.trim();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          IdentityAvatar(url: identity['avatar_url'] as String?, radius: 40),
          const SizedBox(height: 12),
          Text(value('name').isEmpty ? 'Thành viên' : value('name'),
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          Text(vendor ? 'Đơn vị tổ chức tour' : identityRole(identity['role'])),
          if (vendor) ...[
            if (identity['verified'] == true)
              const ListTile(
                  leading: Icon(Icons.verified),
                  title: Text('Đã được phê duyệt')),
            if (value('rating').isNotEmpty)
              ListTile(
                  leading: const Icon(Icons.star_outline),
                  title: Text('${value('rating')} / 5'),
                  subtitle: Text(
                      '${value('total_reviews').isEmpty ? '0' : value('total_reviews')} đánh giá')),
            for (final field in ['phone', 'email'])
              if (value(field).isNotEmpty)
                ListTile(
                    leading: Icon(field == 'phone'
                        ? Icons.phone_outlined
                        : Icons.email_outlined),
                    title: SelectableText(value(field))),
            if (value('phone').isEmpty && value('email').isEmpty)
              const Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('Chưa có thông tin liên hệ công khai.')),
          ],
          const SizedBox(height: 12),
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Đóng')),
        ]),
      ),
    ),
  );
}
