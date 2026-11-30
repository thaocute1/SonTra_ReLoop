import 'package:flutter/material.dart';
import '../../auth/data/services/auth_session.dart';
import '../data/trip_repository.dart';
import '../domain/trip.dart';
import 'guide_profile_page.dart';
import 'trip_detail_page.dart';
import 'chat_groups_page.dart';

class GuideDashboardPage extends StatefulWidget {
  const GuideDashboardPage({super.key, this.onLogout, this.guide = true});
  final VoidCallback? onLogout;
  final bool guide;
  @override
  State<GuideDashboardPage> createState() => _GuideDashboardPageState();
}

class _GuideDashboardPageState extends State<GuideDashboardPage> {
  final _repository = TripRepository();
  late Future<List<Trip>> _future;
  int _filter = 0;
  bool _refreshing = false;
  bool _confirmingLogout = false;
  @override
  void initState() {
    super.initState();
    _load();
  }

  void _load() {
    _future = _repository.trips(guide: widget.guide);
  }

  @override
  void dispose() {
    _repository.close();
    super.dispose();
  }

  void _message(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _refresh({bool notify = true}) async {
    if (_refreshing || !mounted) return;
    setState(() {
      _refreshing = true;
      _load();
    });
    try {
      final trips = await _future;
      if (mounted && notify) {
        _message(trips.any((trip) => trip.json['cached'] == true)
            ? 'Chưa kết nối được máy chủ. Đang xem dữ liệu đã lưu.'
            : 'Đã cập nhật danh sách chuyến đi.');
      }
    } catch (error) {
      if (mounted && notify) _message('Không thể làm mới: $error');
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  Future<void> _logout() async {
    if (_confirmingLogout || widget.onLogout == null) return;
    setState(() => _confirmingLogout = true);
    try {
      final pending = await _repository.pending();
      if (!mounted) return;
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Đăng xuất?'),
          content: Text(pending.isEmpty
              ? 'Bạn muốn đăng xuất và trở về màn hình đăng nhập?'
              : 'Còn ${pending.length} thao tác chưa đồng bộ. Dữ liệu vẫn được giữ trên thiết bị cho tài khoản này. Bạn muốn đăng xuất?'),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: const Text('Ở lại')),
            FilledButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text('Đăng xuất')),
          ],
        ),
      );
      if (confirmed == true && mounted) widget.onLogout?.call();
    } catch (_) {
      if (mounted) _message('Không thể đăng xuất lúc này. Vui lòng thử lại.');
    } finally {
      if (mounted) setState(() => _confirmingLogout = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
            title: Text(
                widget.guide ? 'Dẫn đoàn Sơn Trà' : 'Đoàn trekking của tôi'),
            actions: [
              if (widget.guide)
                IconButton(
                    onPressed: () => Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                            builder: (_) => const GuideProfilePage())),
                    icon: const Icon(Icons.person_outline),
                    tooltip: 'Thông tin cá nhân'),
              IconButton(
                  onPressed: _refreshing ? null : () => _refresh(),
                  icon: _refreshing
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh),
                  tooltip: 'Tải lại'),
              if (widget.onLogout != null)
                IconButton(
                    onPressed: _confirmingLogout ? null : _logout,
                    icon: const Icon(Icons.logout),
                    tooltip: 'Đăng xuất'),
            ]),
        body: Column(children: [
          Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Card(
                  child: ListTile(
                leading:
                    const Icon(Icons.forum_outlined, color: Color(0xFF4E7567)),
                title: const Text('Tin nhắn',
                    style: TextStyle(fontWeight: FontWeight.bold)),
                subtitle: const Text('Xem tất cả nhóm chat của bạn'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.push(context,
                    MaterialPageRoute(builder: (_) => const ChatGroupsPage())),
              ))),
          Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                      'Xin chào, ${AuthSession.userName ?? ''}\n${widget.guide ? 'Các chuyến được phân công cho bạn' : 'Các chuyến đã thanh toán có danh sách thành viên'}',
                      style: Theme.of(context).textTheme.titleMedium))),
          Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Wrap(spacing: 8, children: [
                for (final (index, label)
                    in ['Sắp đi', 'Đang đi', 'Lịch sử'].indexed)
                  ChoiceChip(
                      label: Text(label),
                      selected: _filter == index,
                      onSelected: (_) => setState(() => _filter = index)),
              ])),
          Expanded(
              child: FutureBuilder<List<Trip>>(
                  future: _future,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    if (snapshot.hasError) {
                      return Center(
                          child: Padding(
                              padding: const EdgeInsets.all(24),
                              child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text('${snapshot.error}',
                                        textAlign: TextAlign.center),
                                    TextButton(
                                        onPressed: _refresh,
                                        child: const Text('Thử lại')),
                                  ])));
                    }
                    final all = snapshot.data ?? [];
                    final trips = all
                        .where((t) => switch (_filter) {
                              0 => !t.active && !t.closed,
                              1 => t.active,
                              _ => t.closed
                            })
                        .toList();
                    return RefreshIndicator(
                        onRefresh: _refresh,
                        child: ListView(
                            padding: const EdgeInsets.all(16),
                            physics: const AlwaysScrollableScrollPhysics(),
                            children: [
                              if (all.any((t) => t.json['cached'] == true))
                                const Padding(
                                    padding: EdgeInsets.all(12),
                                    child: Text(
                                        'Đang xem danh sách lưu trên máy. Kết nối lại để cập nhật phân công.')),
                              if (trips.isEmpty)
                                const Padding(
                                    padding: EdgeInsets.all(36),
                                    child: Text('Chưa có chuyến trong mục này.',
                                        textAlign: TextAlign.center)),
                              for (final trip in trips)
                                Card(
                                    clipBehavior: Clip.antiAlias,
                                    child: ListTile(
                                      contentPadding: const EdgeInsets.all(16),
                                      leading: CircleAvatar(
                                          child: Icon(trip.active
                                              ? Icons.hiking
                                              : Icons.terrain)),
                                      title: Text(trip.title,
                                          style: const TextStyle(
                                              fontWeight: FontWeight.bold)),
                                      subtitle: Text(
                                          '${trip.date}\n${trip.time}\n${trip.label} · ${trip.json['booked_count']} người đăng ký${widget.guide ? '\n${trip.json['present_count'] ?? 0}/${trip.json['participant_count'] ?? 0} thành viên có mặt' : ''}'),
                                      trailing: const Icon(Icons.chevron_right),
                                      onTap: () async {
                                        await Navigator.push(
                                            context,
                                            MaterialPageRoute<void>(
                                                builder: (_) => TripDetailPage(
                                                    scheduleId: trip.id,
                                                    guide: widget.guide)));
                                        if (mounted) {
                                          await _refresh(notify: false);
                                        }
                                      },
                                    )),
                            ]));
                  })),
        ]),
      );
}
