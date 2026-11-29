import 'package:flutter/material.dart';
import '../domain/vendor_repository.dart';

class VendorGuideDetailPage extends StatefulWidget {
  const VendorGuideDetailPage(
      {super.key, required this.api, required this.guideId});
  final VendorRepository api;
  final String guideId;
  @override
  State<VendorGuideDetailPage> createState() => _VendorGuideDetailPageState();
}

class _VendorGuideDetailPageState extends State<VendorGuideDetailPage> {
  late Future<dynamic> _guide =
      widget.api.request('vendors/guides/${widget.guideId}/');
  bool _deleting = false;
  String _text(dynamic value) =>
      value == null || '$value'.trim().isEmpty || '$value' == 'null'
          ? 'Chưa cập nhật'
          : '$value';

  Future<void> _delete() async {
    final yes = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
              title: const Text('Xóa hướng dẫn viên?'),
              content: const Text(
                  'Hướng dẫn viên sẽ bị xóa khỏi danh sách và không thể đăng nhập. Lịch sử các chuyến đi vẫn được giữ lại.'),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context, false),
                    child: const Text('Giữ lại')),
                FilledButton(
                    onPressed: () => Navigator.pop(context, true),
                    child: const Text('Xóa')),
              ],
            ));
    if (yes != true || !mounted || _deleting) return;
    setState(() => _deleting = true);
    try {
      await widget.api
          .request('vendors/guides/${widget.guideId}/', method: 'DELETE');
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('$error'.replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => _deleting = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Thông tin hướng dẫn viên')),
        body: FutureBuilder<dynamic>(
            future: _guide,
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return Center(
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text('${snapshot.error}'),
                  TextButton(
                      onPressed: () => setState(() => _guide = widget.api
                          .request('vendors/guides/${widget.guideId}/')),
                      child: const Text('Thử lại')),
                ]));
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              final guide = vendorRecord(snapshot.data);
              return ListView(padding: const EdgeInsets.all(20), children: [
                const CircleAvatar(
                    radius: 36, child: Icon(Icons.person_outline, size: 40)),
                const SizedBox(height: 16),
                for (final field in const {
                  'name': 'Họ và tên',
                  'email': 'Email',
                  'phone': 'Số điện thoại',
                  'license_number': 'Số thẻ hướng dẫn viên',
                  'experience_years': 'Số năm kinh nghiệm',
                  'languages': 'Ngôn ngữ',
                  'avg_rating': 'Đánh giá trung bình',
                  'total_reviews': 'Số đánh giá',
                  'status': 'Trạng thái',
                }.entries)
                  ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(field.value,
                          style: const TextStyle(
                              fontSize: 12, color: Color(0xFF718078))),
                      subtitle: Text(
                          field.key == 'languages' && guide[field.key] is List
                              ? _text((guide[field.key] as List).join(', '))
                              : field.key == 'status' &&
                                      guide[field.key] == 'active'
                                  ? 'Đang hoạt động'
                                  : _text(guide[field.key]))),
                const SizedBox(height: 20),
                OutlinedButton.icon(
                    onPressed: _deleting ? null : _delete,
                    style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.red.shade700),
                    icon: const Icon(Icons.delete_outline),
                    label:
                        Text(_deleting ? 'Đang xóa…' : 'Xóa hướng dẫn viên')),
              ]);
            }),
      );
}
