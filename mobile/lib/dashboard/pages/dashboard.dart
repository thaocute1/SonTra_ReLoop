import '../../chat/pages/chat_sheet.dart';
import '../widgets/weather_card.dart';
import 'package:flutter/material.dart';
import '../../auth/data/services/auth_session.dart';
import '../../guide/pages/guide_dashboard_page.dart';
import '../../community/pages/community_page.dart';
import '../../health/pages/health_page.dart';

import '../data/repositories/dashboard_repository_impl.dart';
import '../domain/entities/dashboard_summary.dart';
import '../domain/usecases/get_dashboard_use_case.dart';
import 'safe_trekking_page.dart';
import '../../missions/pages/mission_list_page.dart';
import '../../profile/pages/profile_page.dart';
import '../../rewards/pages/rewards_page.dart';
import '../widgets/bottom_navigation.dart';
import '../../rewards/data/reward_repository.dart';
import '../../flash_sales/data/flash_sale_repository.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../flash_sales/pages/flash_sale_page.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key, this.userName, this.onLogout});

  final String? userName;
  final VoidCallback? onLogout;

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  static const _ink = Color(0xFF26332D);
  static const _forest = Color(0xFF4E7567);
  static const _softForest = Color(0xFFE6EFEB);
  static const _muted = Color(0xFF718078);
  static const _background = Color(0xFFF8FAF8);
  static const _orange = Color(0xFFE47A25);

  int _selectedTab = 0;
  late Future<Map<String, dynamic>> _stats =
      const RewardRepository().getStats();

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_refreshPoints);
  }

  void _refreshPoints() {
    setState(() {
      _stats = const RewardRepository().getStats();
    });
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_refreshPoints);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final summary = GetDashboardUseCase(
      DashboardRepositoryImpl(userName: widget.userName),
    )();

    return FutureBuilder<Map<String, dynamic>>(
      future: _stats,
      builder: (context, snapshot) {
        final points = snapshot.data?['points'];
        final syncedSummary = points is num
            ? DashboardSummary(
                userName: summary.userName,
                completedTrails: summary.completedTrails,
                greenPoints: points.toInt(),
                currentStreak: summary.currentStreak,
                nextTrail: summary.nextTrail,
                recentActivities: summary.recentActivities,
              )
            : DashboardSummary(
                userName: summary.userName,
                completedTrails: summary.completedTrails,
                greenPoints: 0,
                currentStreak: summary.currentStreak,
                nextTrail: summary.nextTrail,
                recentActivities: summary.recentActivities,
              );
        return PopScope(
          canPop: _selectedTab == 0,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop && _selectedTab != 0) _handleTabChanged(0);
          },
          child: Scaffold(
            floatingActionButton: _selectedTab == 1
                ? FloatingActionButton.extended(
                    onPressed: () => Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                            builder: (_) =>
                                const GuideDashboardPage(guide: false))),
                    icon: const Icon(Icons.groups),
                    label: const Text('Đoàn của tôi'))
                : null,
            backgroundColor: _background,
            body: IndexedStack(
              index: _selectedTab,
              children: [
                _buildHomeTab(summary, syncedSummary),
                SafeTrekkingPage(onBack: () => _handleTabChanged(0)),
                MissionListPage(onBack: () => _handleTabChanged(0)),
                const RewardsPage(),
                ProfilePage(
                  userName: AuthSession.userName ?? widget.userName ?? 'Bạn',
                  onLogout: widget.onLogout,
                ),
              ],
            ),
            bottomNavigationBar: DashboardBottomNavigation(
              selectedIndex: _selectedTab,
              onChanged: _handleTabChanged,
            ),
          ),
        );
      },
    );
  }

  Widget _buildHomeTab(
      DashboardSummary summary, DashboardSummary syncedSummary) {
    return SafeArea(
      child: Stack(
        children: [
          CustomScrollView(
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
                sliver: SliverList(
                  delegate: SliverChildListDelegate([
                    _TopBar(summary: syncedSummary, onLogout: widget.onLogout),
                    const SizedBox(height: 18),
                    _Greeting(userName: summary.userName),
                    const SizedBox(height: 14),
                    const WeatherCard(),
                    const SizedBox(height: 16),
                    _QuickActions(
                      onHealthTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                              builder: (_) => const HealthPage())),
                      onTrekkingTap: () => _handleTabChanged(1),
                      onMissionTap: () => _handleTabChanged(2),
                      onRewardsTap: () => _handleTabChanged(3),
                      onCommunityTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                            builder: (_) => const CommunityPage()),
                      ),
                    ),
                    const SizedBox(height: 16),
                    _FlashSale(points: syncedSummary.greenPoints),
                  ]),
                ),
              ),
            ],
          ),
          Positioned(
            right: 18,
            bottom: 72,
            child: _ChatButton(onPressed: () => _showChat(context)),
          ),
        ],
      ),
    );
  }

  void _handleTabChanged(int index) {
    if (index < 0 || index > 4 || index == _selectedTab) return;
    setState(() => _selectedTab = index);
  }

  void _showChat(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      clipBehavior: Clip.antiAlias,
      builder: (_) => const ChatSheet(),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.summary, this.onLogout});

  final DashboardSummary summary;
  final VoidCallback? onLogout;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Text(
          'Sơn Trà ReLoop',
          style: TextStyle(
            color: _DashboardPageState._ink,
            fontSize: 17,
            fontWeight: FontWeight.w800,
          ),
        ),
        const Spacer(),
        const Icon(Icons.more_horiz_rounded, color: _DashboardPageState._muted),
        const SizedBox(width: 8),
        TextButton.icon(
          onPressed: onLogout,
          icon: const Icon(Icons.eco_rounded, size: 14),
          label: Text('${summary.greenPoints} Re-Points'),
          style: TextButton.styleFrom(
            foregroundColor: _DashboardPageState._forest,
            backgroundColor: _DashboardPageState._softForest,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
            minimumSize: Size.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            textStyle:
                const TextStyle(fontSize: 10, fontWeight: FontWeight.w700),
          ),
        ),
      ],
    );
  }
}

class _Greeting extends StatelessWidget {
  const _Greeting({required this.userName});

  final String userName;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        CircleAvatar(
          radius: 19,
          backgroundColor: _DashboardPageState._softForest,
          child: const Icon(Icons.person_rounded,
              color: _DashboardPageState._forest, size: 21),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Xin chào,',
                style:
                    TextStyle(color: _DashboardPageState._muted, fontSize: 10)),
            Text(
              userName,
              style: const TextStyle(
                  color: _DashboardPageState._ink,
                  fontSize: 12,
                  fontWeight: FontWeight.w800),
            ),
          ],
        ),
      ],
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions(
      {required this.onTrekkingTap,
      required this.onMissionTap,
      required this.onRewardsTap,
      required this.onHealthTap,
      required this.onCommunityTap});

  final VoidCallback onTrekkingTap;
  final VoidCallback onMissionTap;
  final VoidCallback onRewardsTap;
  final VoidCallback onCommunityTap;
  final VoidCallback onHealthTap;

  @override
  Widget build(BuildContext context) {
    final actions = [
      (Icons.show_chart_rounded, 'Trekking An\ntoàn', onTrekkingTap),
      (Icons.star_border_rounded, 'Nhiệm vụ Xanh', onMissionTap),
      (Icons.card_giftcard_rounded, 'Đổi Phần\nthưởng', onRewardsTap),
      (Icons.forum_outlined, 'Chia sẻ cộng đồng', onCommunityTap),
      (Icons.favorite_outline, 'Sức khỏe của tôi', onHealthTap),
    ];

    return GridView.builder(
      itemCount: actions.length,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 10,
        mainAxisSpacing: 20,
        mainAxisExtent: 106,
      ),
      itemBuilder: (context, index) => _ActionTile(
        icon: actions[index].$1,
        label: actions[index].$2,
        onTap: actions[index].$3,
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({required this.icon, required this.label, this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: _DashboardPageState._softForest,
      borderRadius: BorderRadius.circular(13),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(13),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 13, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8)),
                child: Icon(icon, color: _DashboardPageState._forest, size: 21),
              ),
              Text(
                label,
                style: const TextStyle(
                    color: _DashboardPageState._ink,
                    fontSize: 12,
                    height: 1.15,
                    fontWeight: FontWeight.w800),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FlashSale extends StatefulWidget {
  const _FlashSale({required this.points});

  final int points;

  @override
  State<_FlashSale> createState() => _FlashSaleState();
}

class _FlashSaleState extends State<_FlashSale> {
  late Future<FlashSaleSession?> _session =
      const FlashSaleRepository().getActiveSession();

  Future<void> _open() async {
    await Navigator.push(context,
        MaterialPageRoute<void>(builder: (_) => const FlashSalePage()));
    if (mounted) {
      final session = const FlashSaleRepository().getActiveSession();
      setState(() {
        _session = session;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<FlashSaleSession?>(
      future: _session,
      builder: (context, snapshot) {
        final session = snapshot.data;
        return Container(
          padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
          decoration: BoxDecoration(
              color: const Color(0xFFFFF1E4),
              borderRadius: BorderRadius.circular(17)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.bolt_rounded,
                      color: _DashboardPageState._orange, size: 20),
                  const SizedBox(width: 5),
                  const Text('Flash Sale hôm nay',
                      style: TextStyle(
                          color: _DashboardPageState._ink,
                          fontSize: 17,
                          fontWeight: FontWeight.w800)),
                  const Spacer(),
                  TextButton(
                    onPressed: _open,
                    style: TextButton.styleFrom(
                        foregroundColor: _DashboardPageState._orange,
                        padding: EdgeInsets.zero,
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap),
                    child:
                        const Text('Xem tất cả', style: TextStyle(fontSize: 9)),
                  ),
                ],
              ),
              const SizedBox(height: 7),
              Row(
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                        color: _DashboardPageState._ink,
                        borderRadius: BorderRadius.circular(9)),
                    child: Text(
                        snapshot.connectionState != ConnectionState.done
                            ? 'Đang tải Flash Sale...'
                            : snapshot.hasError
                                ? 'Không tải được phiên'
                                : session == null
                                    ? 'Chưa có phiên'
                                    : session.isLive
                                        ? 'Đang diễn ra'
                                        : 'Sắp mở',
                        style: TextStyle(color: Colors.white, fontSize: 9)),
                  ),
                  const Spacer(),
                  Text('${widget.points} điểm xanh đang có',
                      style: const TextStyle(
                          color: _DashboardPageState._muted, fontSize: 9)),
                ],
              ),
              const SizedBox(height: 12),
              if (session?.items.isNotEmpty == true)
                Row(
                  children: [
                    for (final item in session!.items.take(2))
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(right: 10),
                          child: _SaleItem(
                              title: '-${item.discount}%',
                              subtitle: item.title,
                              onTap: _open),
                        ),
                      ),
                  ],
                )
              else if (snapshot.connectionState == ConnectionState.done &&
                  !snapshot.hasError)
                const Text('Chưa có tour ưu đãi.',
                    style: TextStyle(color: _DashboardPageState._muted)),
            ],
          ),
        );
      },
    );
  }
}

class _SaleItem extends StatelessWidget {
  const _SaleItem({required this.title, required this.subtitle, this.onTap});

  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        height: 78,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
            color: Colors.white,
            border: Border.all(color: const Color(0xFFF2D8C0)),
            borderRadius: BorderRadius.circular(12)),
        child: InkWell(
          onTap: onTap,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(title,
                  style: const TextStyle(
                      color: _DashboardPageState._orange,
                      fontSize: 13,
                      fontWeight: FontWeight.w800)),
              const SizedBox(height: 3),
              Text(subtitle,
                  style: const TextStyle(
                      color: _DashboardPageState._muted, fontSize: 10)),
            ],
          ),
        ),
      ),
    );
  }
}

class _ChatButton extends StatelessWidget {
  const _ChatButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        FloatingActionButton(
          heroTag: 'dashboard-chat',
          tooltip: 'Trợ lý AI Sơn Trà',
          onPressed: onPressed,
          mini: true,
          backgroundColor: _DashboardPageState._forest,
          foregroundColor: Colors.white,
          child: const Icon(Icons.smart_toy_outlined, size: 23),
        ),
        Positioned(
          right: -1,
          top: -1,
          child: Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
                color: Colors.redAccent,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 1.5)),
          ),
        ),
      ],
    );
  }
}
