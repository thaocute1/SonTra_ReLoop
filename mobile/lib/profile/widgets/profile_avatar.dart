import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../data/profile_repository.dart';

class ProfileAvatar extends StatefulWidget {
  const ProfileAvatar({super.key});

  @override
  State<ProfileAvatar> createState() => _ProfileAvatarState();
}

class _ProfileAvatarState extends State<ProfileAvatar> {
  bool _busy = false;
  String? _failedUrl;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      await const ProfileRepository().getProfile();
      if (mounted) setState(() {});
    } catch (_) {
      // Keep the current session avatar when the network is unavailable.
    }
  }

  Future<void> _pick() async {
    setState(() => _busy = true);
    try {
      final photo = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 88,
      );
      if (photo == null) return;
      final bytes = await photo.readAsBytes();
      if (bytes.length > 5 * 1024 * 1024) {
        throw Exception('Ảnh phải nhỏ hơn hoặc bằng 5 MB.');
      }
      await const ProfileRepository().uploadAvatar(bytes, photo.name);
      if (mounted) {
        setState(() => _failedUrl = null);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Đã cập nhật ảnh đại diện.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể đổi ảnh đại diện. $error')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final raw = AuthSession.avatarUrl;
    final url = raw == null
        ? null
        : Uri.parse(Appconfig.baseUrl).resolve(raw).toString();
    final image = url == null || url == _failedUrl ? null : NetworkImage(url);
    return Center(
      child: Semantics(
        button: true,
        label: 'Đổi ảnh đại diện từ thư viện',
        child: InkWell(
          onTap: _busy ? null : _pick,
          borderRadius: BorderRadius.circular(40),
          child: SizedBox(
            width: 80,
            height: 80,
            child: Stack(alignment: Alignment.center, children: [
              CircleAvatar(
                radius: 36,
                backgroundImage: image,
                onBackgroundImageError: image == null
                    ? null
                    : (error, stack) {
                        if (mounted) setState(() => _failedUrl = url);
                      },
                child: image == null
                    ? const Icon(Icons.person_outline, size: 36)
                    : null,
              ),
              if (_busy) const CircularProgressIndicator(),
              if (!_busy)
                const Positioned(
                  right: 0,
                  bottom: 0,
                  child: CircleAvatar(
                      radius: 13, child: Icon(Icons.photo_library, size: 16)),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}
