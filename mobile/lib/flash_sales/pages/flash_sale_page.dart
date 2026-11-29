import 'dart:async';

import 'package:flutter/material.dart';

import '../../booking/pages/booking_page.dart';
import '../../tours/data/tour_repository.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../data/flash_sale_repository.dart';
import '../domain/entities/flash_sale.dart';

class FlashSalePage extends StatefulWidget {
  const FlashSalePage(
      {super.key,
      this.repository = const FlashSaleRepository(),
      this.tours = const TourRepositoryImpl()});

  final FlashSaleRepository repository;
  final TourRepository tours;

  @override
  State<FlashSalePage> createState() => _FlashSalePageState();
}

class _FlashSalePageState extends State<FlashSalePage> {
  late Future<FlashSaleSession?> _session;
  Timer? _timer;
  DateTime? _boundary;
  int _remaining = 0;
  bool _opening = false;
  String _tourType = 'individual';
  List<FlashSaleSession> _sessions = [];
  int? _selectedSessionId;

  @override
  void initState() {
    super.initState();
    _session = _load();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      final boundary = _boundary;
      if (boundary == null) return;
      final seconds = _secondsUntil(boundary);
      if (seconds == 0) {
        _reload();
      } else if (seconds != _remaining) {
        setState(() => _remaining = seconds);
      }
    });
  }

  int _secondsUntil(DateTime boundary) {
    final milliseconds = boundary.difference(DateTime.now()).inMilliseconds;
    return milliseconds <= 0 ? 0 : (milliseconds + 999) ~/ 1000;
  }

  Future<FlashSaleSession?> _load() async {
    _boundary = null;
    _remaining = 0;
    final sessions = await widget.repository.getSessions();
    if (!mounted) return null;
    _sessions = sessions;
    FlashSaleSession? session;
    for (final candidate in sessions) {
      if (candidate.id == _selectedSessionId) session = candidate;
    }
    session ??= sessions.where((s) => s.isLive && !s.ended).firstOrNull ??
        sessions.where((s) => !s.ended).firstOrNull ??
        sessions.firstOrNull;
    _selectedSessionId = session?.id;
    if (session != null) {
      _boundary = session.ended
          ? null
          : session.boundary ??
              DateTime.now().add(Duration(seconds: session.countdown));
      _remaining = _boundary == null ? 0 : _secondsUntil(_boundary!);
      // A stale response must not cause a refresh loop.
      if (_remaining == 0) _boundary = null;
    }
    return session;
  }

  void _selectSession(FlashSaleSession session) {
    if (_opening) return;
    setState(() {
      _selectedSessionId = session.id;
      _session = Future.value(session);
      _boundary = session.ended
          ? null
          : session.boundary ??
              DateTime.now().add(Duration(seconds: session.countdown));
      _remaining = _boundary == null ? 0 : _secondsUntil(_boundary!);
      if (_remaining == 0) _boundary = null;
    });
  }

  void _reload() {
    final session = _load();
    setState(() {
      _session = session;
    });
  }

  Future<void> _openBooking(FlashSaleItem item) async {
    if (_opening || _remaining == 0) return;
    final session = _session;
    final boundary = _boundary!;
    setState(() => _opening = true);
    try {
      final tour = await widget.tours.getTour(item.tourId);
      if (!mounted || session != _session || _secondsUntil(boundary) == 0) {
        return;
      }
      await Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => BookingPage(tour: tour, flashSaleItem: item),
      ));
      if (mounted) _reload();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$error')),
        );
      }
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: const Color(0xFFFFFFFF),
        appBar: AppBar(
          title: const Text('Săn Deal Trekking',
              style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
          centerTitle: true,
          scrolledUnderElevation: 0,
          leading: Padding(
            padding: const EdgeInsets.all(8),
            child: IconButton.outlined(
              style: IconButton.styleFrom(
                  side: const BorderSide(color: Color(0xFFE7ECE9))),
              onPressed: () => Navigator.maybePop(context),
              icon: const Icon(Icons.arrow_back, size: 20),
            ),
          ),
          backgroundColor: const Color(0xFFFFFFFF),
        ),
        body: FutureBuilder<FlashSaleSession?>(
          future: _session,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            final session = snapshot.data;
            if (session == null) {
              return Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text(snapshot.hasError
                    ? 'Không thể tải Flash Sale.'
                    : 'Hiện chưa có phiên Flash Sale.'),
                TextButton(onPressed: _reload, child: const Text('Tải lại')),
              ]));
            }
            final items = session.items
                .where((item) => item.tourType == _tourType)
                .toList();
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                _Countdown(
                    sessions: _sessions,
                    selectedId: session.id,
                    onSelect: _selectSession,
                    ended: session.ended,
                    seconds: _remaining,
                    live: session.isLive,
                    startsAt: session.startsAt,
                    endsAt: session.endsAt),
                const SizedBox(height: 12),
                _participationFilter(),
                const SizedBox(height: 12),
                if (session.items.isNotEmpty && items.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 24),
                    child: Text('Chưa có tour Flash Sale cho hình thức này.',
                        textAlign: TextAlign.center),
                  ),
                if (session.items.isEmpty) ...[
                  const Text('Phiên này chưa có tour ưu đãi được duyệt.'),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: _reload,
                      child: const Text('Tải lại'),
                    ),
                  ),
                ],
                ...items.map((item) => _ItemCard(
                    item: item,
                    label: item.remainingSlots <= 0
                        ? 'Hết suất'
                        : session.ended
                            ? 'Đã kết thúc'
                            : !session.isLive
                                ? 'Sắp mở'
                                : _remaining == 0
                                    ? 'Đã kết thúc'
                                    : 'Đặt ngay',
                    onTap: !_opening &&
                            session.isLive &&
                            _remaining > 0 &&
                            item.remainingSlots > 0
                        ? () => _openBooking(item)
                        : null)),
              ],
            );
          },
        ),
      );

  Widget _participationFilter() => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFE1E9E5)),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Hình thức tham gia',
              style: TextStyle(
                  fontWeight: FontWeight.w800, color: Color(0xFF26332D))),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 4, children: [
            for (final type in const {
              'individual': 'Cá nhân',
              'family': 'Gia đình',
              'corporate': 'Doanh nghiệp'
            }.entries)
              ChoiceChip(
                label: Text(type.value),
                selected: _tourType == type.key,
                selectedColor: const Color(0xFFFCEBDD),
                backgroundColor: const Color(0xFFF8FAF8),
                side: BorderSide(
                    color: _tourType == type.key
                        ? const Color(0xFFFCEBDD)
                        : const Color(0xFFBFCCC6)),
                labelStyle:
                    const TextStyle(color: Color(0xFF26332D), fontSize: 12),
                onSelected: (_) => setState(() => _tourType = type.key),
              ),
          ]),
        ]),
      );
}

class _Countdown extends StatelessWidget {
  const _Countdown(
      {required this.seconds,
      required this.live,
      this.startsAt,
      this.endsAt,
      required this.sessions,
      required this.selectedId,
      required this.onSelect,
      required this.ended});
  final List<FlashSaleSession> sessions;
  final int selectedId;
  final ValueChanged<FlashSaleSession> onSelect;
  final bool ended;
  final int seconds;
  final bool live;
  final DateTime? startsAt;
  final DateTime? endsAt;

  String _time(DateTime value) {
    final local = value.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final countdown =
        '${(seconds ~/ 3600).toString().padLeft(2, '0')}:${(seconds % 3600 ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}';
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
          color: const Color(0xFFFCF1E6),
          borderRadius: BorderRadius.circular(22)),
      child: Column(children: [
        if (sessions.any((s) => s.startsAt != null)) ...[
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (final session in sessions)
                InkWell(
                  key: ValueKey('flash-session-${session.id}'),
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => onSelect(session),
                  child: Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    child: Column(children: [
                      if (session.name.isNotEmpty)
                        Text(session.name,
                            style: const TextStyle(fontSize: 11)),
                      if (session.startsAt != null)
                        Text(
                            '${session.startsAt!.toLocal().day}/${session.startsAt!.toLocal().month}',
                            style: const TextStyle(
                                fontSize: 10, color: Color(0xFF64736D))),
                      const SizedBox(height: 4),
                      _slot(
                          session.startsAt == null
                              ? 'Phiên'
                              : _time(session.startsAt!),
                          session.ended
                              ? 'Đã qua'
                              : session.isLive
                                  ? 'Đang diễn ra'
                                  : 'Sắp mở',
                          session.id == selectedId),
                    ]),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 18),
        ],
        Row(children: [
          const Icon(Icons.bolt_outlined, size: 24, color: Color(0xFF344C42)),
          const SizedBox(width: 4),
          const Text('Flash Sale',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
          const Spacer(),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(
                color: const Color(0xFF30483F),
                borderRadius: BorderRadius.circular(20)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.timer_outlined, size: 14, color: Colors.white),
              const SizedBox(width: 5),
              Text(
                  ended
                      ? 'Đã kết thúc '
                      : live
                          ? 'Kết thúc sau '
                          : 'Bắt đầu sau ',
                  style: const TextStyle(color: Colors.white, fontSize: 11)),
              Text(countdown,
                  style: const TextStyle(
                      color: Color(0xFFFFBD58),
                      fontSize: 12,
                      fontWeight: FontWeight.w800)),
            ]),
          ),
        ]),
        if (startsAt == null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
                live
                    ? (seconds > 0 ? 'Đang diễn ra' : 'Đã kết thúc')
                    : 'Sắp mở',
                style: const TextStyle(fontSize: 12)),
          ),
      ]),
    );
  }

  Widget _slot(String time, String label, bool selected) => Column(children: [
        Text(time,
            style: TextStyle(
                fontWeight: FontWeight.w800,
                color: selected
                    ? const Color(0xFFE65332)
                    : const Color(0xFF30483F))),
        const SizedBox(height: 4),
        Text(label,
            style: TextStyle(
                fontSize: 11,
                color: selected
                    ? const Color(0xFFE65332)
                    : const Color(0xFF64736D))),
        const SizedBox(height: 6),
        Container(
            height: 2,
            width: 48,
            color: selected ? const Color(0xFFE65332) : Colors.transparent),
      ]);
}

class _ItemCard extends StatelessWidget {
  const _ItemCard(
      {required this.item, required this.onTap, required this.label});
  final FlashSaleItem item;
  final VoidCallback? onTap;
  final String label;
  static const _orange = Color(0xFFE65332);

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 16),
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFE5EAE6)),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Stack(children: [
            SizedBox(
                height: 165,
                width: double.infinity,
                child: item.imageUrl.isNotEmpty
                    ? Image.network(item.imageUrl,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => _placeholder())
                    : _placeholder()),
            Positioned(
                top: 14,
                left: 14,
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                      color: const Color(0xFFBB402B),
                      borderRadius: BorderRadius.circular(20)),
                  child: Text('-${item.discount}%',
                      style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                          fontSize: 12)),
                )),
          ]),
          Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(item.title,
                        style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF273D33))),
                    if (item.durationHours != null) ...[
                      const SizedBox(height: 7),
                      Row(children: [
                        const Icon(Icons.hourglass_bottom,
                            size: 14, color: Color(0xFF76847B)),
                        const SizedBox(width: 5),
                        Text('${item.durationHours} giờ',
                            style: const TextStyle(
                                fontSize: 12, color: Color(0xFF76847B)))
                      ]),
                    ],
                    const SizedBox(height: 7),
                    Text('Hình thức: ${item.tourTypeLabel}',
                        style: const TextStyle(
                            color: Color(0xFF4E7567),
                            fontSize: 12,
                            fontWeight: FontWeight.w600)),
                    const SizedBox(height: 12),
                    Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 7),
                        decoration: BoxDecoration(
                            color: const Color(0xFFFCEEE1),
                            borderRadius: BorderRadius.circular(20)),
                        child: Row(children: [
                          const Icon(Icons.local_fire_department_outlined,
                              color: _orange, size: 16),
                          const SizedBox(width: 5),
                          Expanded(
                              child: Text(
                                  item.remainingSlots > 0
                                      ? 'Còn ${item.remainingSlots} suất ưu đãi'
                                      : 'Ưu đãi đã hết suất',
                                  style: const TextStyle(
                                      color: _orange,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600)))
                        ])),
                    const SizedBox(height: 12),
                    const Divider(height: 1, color: Color(0xFFF0E8E0)),
                    const SizedBox(height: 12),
                    Row(children: [
                      Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                            Text(_money(item.originalPrice),
                                style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xFF8D9890),
                                    decoration: TextDecoration.lineThrough)),
                            const SizedBox(height: 3),
                            Text(_money(item.promoPrice),
                                style: const TextStyle(
                                    fontSize: 18,
                                    color: _orange,
                                    fontWeight: FontWeight.w800)),
                          ])),
                      FilledButton(
                          style: FilledButton.styleFrom(
                              backgroundColor: _orange,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 20, vertical: 12),
                              textStyle:
                                  const TextStyle(fontWeight: FontWeight.w700)),
                          onPressed: onTap,
                          child: Text(label)),
                    ]),
                  ])),
        ]),
      );

  Widget _placeholder() => Container(
      color: const Color(0xFFEAF0EA),
      child: const Center(
          child: Icon(Icons.landscape_outlined,
              size: 48, color: Color(0xFF8B9E90))));

  String _money(int value) =>
      '${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')} đ';
}
