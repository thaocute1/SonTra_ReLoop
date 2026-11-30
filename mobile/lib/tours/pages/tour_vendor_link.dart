import 'package:flutter/material.dart';
import '../../profile/widgets/public_identity.dart';
import '../domain/entities/tour.dart';

class TourVendorLink extends StatelessWidget {
  const TourVendorLink({super.key, required this.tour});
  final Tour tour;

  @override
  Widget build(BuildContext context) {
    final name = '${tour.vendor['name'] ?? ''}'.trim();
    if (name.isEmpty) return const SizedBox.shrink();
    return InkWell(
      onTap: () => showIdentityDetails(context, tour.vendor, vendor: true),
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(children: [
          IdentityAvatar(url: tour.vendor['avatar_url'] as String?, radius: 12),
          const SizedBox(width: 6),
          Expanded(
              child: Text('Đăng bởi: $name',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style:
                      const TextStyle(color: Color(0xFF4E7567), fontSize: 11))),
          const Icon(Icons.chevron_right, size: 16),
        ]),
      ),
    );
  }
}
