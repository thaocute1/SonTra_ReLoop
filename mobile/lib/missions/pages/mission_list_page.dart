import 'package:flutter/material.dart';

import '../data/mission_repository.dart';
import '../domain/entities/mission.dart';
import '../domain/usecases/get_missions_use_case.dart';
import '../../community/pages/community_page.dart';
import '../../dashboard/widgets/bottom_navigation.dart';
import 'mission_verify_page.dart';

class MissionListPage extends StatefulWidget {
  const MissionListPage(
      {super.key, MissionRepositoryImpl? repository, this.onTabChanged, this.onBack})
      : repository = repository ?? const MissionRepositoryImpl();

  final MissionRepositoryImpl repository;
  final ValueChanged<int>? onTabChanged;
  final VoidCallback? onBack;

  @override
  State<MissionListPage> createState() => _MissionListPageState();
}

class _MissionListPageState extends State<MissionListPage> {
  late Future<List<Mission>> _missions;

  @override
  void initState() {
    super.initState();
    _missions = GetMissionsUseCase(widget.repository)();
  }

  Future<void> _reload() async {
    final request = GetMissionsUseCase(widget.repository)();
    setState(() {
      _missions = request;
    });
    try {
      await request;
    } catch (_) {
      // FutureBuilder displays the error.
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: const Color(0xFFF8FAF8),
        appBar: AppBar(
          backgroundColor: const Color(0xFF4E7567),
          foregroundColor: Colors.white,
          leading: IconButton(
            tooltip: 'Quay lại',
            icon: const Icon(Icons.arrow_back),
            onPressed: widget.onBack ?? () {
              if (Navigator.canPop(context)) {
                Navigator.pop(context);
              } else {
                widget.onTabChanged?.call(0);
              }
            },
          ),
          title: const Text('Hành động nhỏ - Tác động lớn',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
          actions: [
            IconButton(
              tooltip: 'Cộng đồng Xanh',
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => const CommunityPage()),
              ),
              icon: const Icon(Icons.groups_rounded),
            ),
          ],
        ),
        body: RefreshIndicator(
          onRefresh: _reload,
          child: FutureBuilder<List<Mission>>(
            future: _missions,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError) {
                return _message('Không thể tải nhiệm vụ. Hãy thử lại.');
              }
              final missions = snapshot.data ?? const <Mission>[];
              if (missions.isEmpty) return _message('Chưa có nhiệm vụ mới.');
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                      '${missions.where((item) => item.isCompleted).length}'
                      '/${missions.length} nhiệm vụ đã hoàn thành',
                      style: const TextStyle(color: Color(0xFF6D7D75))),
                  const SizedBox(height: 12),
                  ...missions.map((mission) =>
                      _MissionCard(mission: mission, onCompleted: _reload)),
                ],
              );
            },
          ),
        ),
        bottomNavigationBar: widget.onTabChanged == null
            ? null
            : DashboardBottomNavigation(
                selectedIndex: 2, onChanged: _handleTabChanged),
      );

  void _handleTabChanged(int index) {
    if (index == 2) return;
    Navigator.of(context).pop();
    widget.onTabChanged?.call(index);
  }

  Widget _message(String message) => Center(
        child: Text(message, style: const TextStyle(color: Color(0xFF708078))),
      );
}

class _MissionCard extends StatelessWidget {
  const _MissionCard({required this.mission, required this.onCompleted});

  final Mission mission;
  final VoidCallback onCompleted;

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 12),
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ListTile(
          contentPadding: const EdgeInsets.all(12),
          leading: CircleAvatar(
            backgroundColor: const Color(0xFFE6EFEB),
            child: Icon(mission.isCompleted ? Icons.check : Icons.eco,
                color: const Color(0xFF4E7567)),
          ),
          title: Text(mission.title,
              style: const TextStyle(
                  color: Color(0xFF26332D), fontWeight: FontWeight.w800)),
          subtitle: Text('${mission.description}\n+${mission.points} RE-Points',
              maxLines: 3, overflow: TextOverflow.ellipsis),
          trailing: FilledButton(
            onPressed: mission.isCompleted
                ? null
                : () async {
                    final completed = await Navigator.of(context).push<bool>(
                        MaterialPageRoute<bool>(
                            builder: (_) =>
                                MissionVerifyPage(mission: mission)));
                    if (completed == true && context.mounted) onCompleted();
                  },
            style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF4E7567),
                shape: const StadiumBorder()),
            child: Text(mission.isCompleted ? 'Đã xong' : 'Nhiệm vụ này'),
          ),
        ),
      );
}
