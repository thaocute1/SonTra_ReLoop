import 'package:flutter/material.dart';

import '../../tours/domain/entities/tour.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../auth/data/services/auth_session.dart';
import '../../tours/data/tour_repository.dart';
import '../data/booking_repository.dart';
import '../domain/entities/booking.dart';
import '../domain/usecases/create_booking_use_case.dart';
import 'payment_page.dart';
import 'vnpay_payment_page.dart';

class BookingPage extends StatefulWidget {
  const BookingPage(
      {super.key,
      required this.tour,
      this.initialScheduleId,
      this.flashSaleItem,
      this.repository = const BookingRepository()});

  final Tour tour;
  final String? initialScheduleId;
  final FlashSaleItem? flashSaleItem;
  final BookingRepository repository;

  @override
  State<BookingPage> createState() => _BookingPageState();
}

class _BookingPageState extends State<BookingPage> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController =
      TextEditingController(text: AuthSession.userName ?? '');
  late final TextEditingController _phoneController =
      TextEditingController(text: AuthSession.userPhone ?? '');
  late final TextEditingController _emailController =
      TextEditingController(text: AuthSession.userEmail ?? '');
  TourSchedule? _schedule;
  List<TourSchedule> _schedules = [];
  int _adults = 1;
  int _children = 0;
  bool get _isFamily => widget.tour.tourType == 'family';
  int get _childCount => _isFamily ? _children : 0;
  bool _loading = false;
  bool _refreshingSchedules = false;
  bool _hasUpcomingSchedules = false;
  BookingPayment _payment = BookingPayment.payos;

  @override
  void initState() {
    super.initState();
    _updateSchedules(widget.tour.schedules);
    for (final schedule in _schedules) {
      if (schedule.id == widget.initialScheduleId) _schedule = schedule;
    }
  }

  @override
  void didUpdateWidget(covariant BookingPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_isFamily) _children = 0;
    if (oldWidget.tour != widget.tour) _updateSchedules(widget.tour.schedules);
  }

  void _updateSchedules(List<TourSchedule> schedules) {
    _hasUpcomingSchedules = schedules.isNotEmpty;
    final byId = <String, TourSchedule>{};
    for (final schedule in schedules) {
      if (schedule.id.isNotEmpty &&
          const ['open', 'almost_full'].contains(schedule.status) &&
          schedule.remainingSlots > 0) {
        byId.putIfAbsent(schedule.id, () => schedule);
      }
    }
    _schedules = byId.values.toList()
      ..sort((a, b) =>
          '${a.date} ${a.startTime}'.compareTo('${b.date} ${b.startTime}'));
    _schedule =
        byId[_schedule?.id] ?? (_schedules.isEmpty ? null : _schedules.first);
  }

  Future<void> _refreshSchedules() async {
    setState(() => _refreshingSchedules = true);
    final tourId = widget.tour.id;
    try {
      final tour = await const TourRepositoryImpl().getTour(tourId);
      if (!mounted || widget.tour.id != tourId) return;
      setState(() => _updateSchedules(tour.schedules));
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('$error'.replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => _refreshingSchedules = false);
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final unitPrice = widget.flashSaleItem?.promoPrice ??
        _schedule?.price ??
        widget.tour.price;
    final total =
        unitPrice * _adults + (unitPrice * 0.7 * _childCount).truncate();
    return Scaffold(
      backgroundColor: const Color(0xFFF6F8F6),
      appBar: AppBar(
          title: const Text('Chi tiết thanh toán',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          backgroundColor: const Color(0xFFF6F8F6),
          scrolledUnderElevation: 0,
          actions: [
            IconButton(
              tooltip: 'Cập nhật lịch khởi hành',
              onPressed:
                  _loading || _refreshingSchedules ? null : _refreshSchedules,
              icon: const Icon(Icons.refresh),
            )
          ]),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFE6EBE7)))),
          child: Row(children: [
            Expanded(
                child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                  const Text('Tổng thanh toán',
                      style: TextStyle(fontSize: 11, color: Color(0xFF7C8981))),
                  Text(_money(total),
                      style: const TextStyle(
                          color: Color(0xFFAB3C26),
                          fontSize: 20,
                          fontWeight: FontWeight.w800)),
                ])),
            FilledButton(
              onPressed: _loading || _refreshingSchedules || _schedule == null
                  ? null
                  : _submit,
              style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFAB3C26),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 20, vertical: 14)),
              child: _loading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Tiếp tục thanh toán'),
            ),
          ]),
        ),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              _section([
                const Text('Tóm tắt chuyến đi',
                    style: TextStyle(fontSize: 12, color: Color(0xFF718078))),
                const SizedBox(height: 8),
                Text(widget.tour.title,
                    style: const TextStyle(
                        fontSize: 19, fontWeight: FontWeight.w800)),
                const SizedBox(height: 14),
                Wrap(crossAxisAlignment: WrapCrossAlignment.center, children: [
                  const Icon(Icons.route_outlined,
                      size: 15, color: Color(0xFF718078)),
                  Text(' ${widget.tour.distanceLabel}   ',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 12)),
                  const Icon(Icons.schedule,
                      size: 15, color: Color(0xFF718078)),
                  Text(' ${widget.tour.durationHours} giờ',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 12)),
                  if (widget.flashSaleItem != null) ...[
                    const SizedBox(width: 10),
                    const Chip(
                        label: Text('Flash Sale',
                            style:
                                TextStyle(color: Colors.white, fontSize: 11)),
                        backgroundColor: Color(0xFFAB3C26),
                        side: BorderSide.none,
                        visualDensity: VisualDensity.compact),
                  ],
                ]),
              ]),
              const SizedBox(height: 12),
              _section([
                const Text('Lịch khởi hành',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  key: ValueKey(_schedule?.id),
                  initialValue: _schedule?.id,
                  items: [
                    for (final item in _schedules)
                      DropdownMenuItem(
                          value: item.id,
                          child: Text(
                              '${item.formattedDate}  ${item.startTime} - ${item.endTime}')),
                  ],
                  onChanged: _loading ||
                          _refreshingSchedules ||
                          _schedules.isEmpty
                      ? null
                      : (value) => setState(() => _schedule =
                          _schedules.firstWhere((item) => item.id == value)),
                  decoration: const InputDecoration(
                      border: OutlineInputBorder(),
                      labelText: 'Chọn ngày và giờ'),
                ),
                if (_schedules.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      _hasUpcomingSchedules
                          ? 'Các lịch sắp khởi hành hiện không còn chỗ để đặt.'
                          : 'Đơn vị tổ chức chưa mở lịch sắp khởi hành.',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 11),
                    ),
                  ),
                const SizedBox(height: 16),
                if (_schedule != null) ...[
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final item
                        in _schedules.where((s) => s.date == _schedule!.date))
                      ChoiceChip(
                        label: Text(
                            '${_shortTime(item.startTime)} – ${_shortTime(item.endTime)}\nCòn ${item.remainingSlots} chỗ'),
                        selected: item.id == _schedule!.id,
                        selectedColor: const Color(0xFFFCEBDD),
                        onSelected: _loading
                            ? null
                            : (_) => setState(() => _schedule = item),
                      ),
                  ]),
                  const SizedBox(height: 18),
                ],
              ]),
              const SizedBox(height: 12),
              _section([
                const Text('Số lượng tham gia',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                Text('Còn $_availableSlots chỗ trống',
                    style: const TextStyle(
                        color: Color(0xFF718078), fontSize: 12)),
                _counter('Người lớn', unitPrice, _adults,
                    (value) => setState(() => _adults = value)),
                if (_isFamily) ...[
                  _counter('Trẻ em', (unitPrice * 0.7).truncate(), _children,
                      (value) => setState(() => _children = value)),
                  const Text('Vé trẻ em bằng 70% giá vé người lớn.',
                      style: TextStyle(fontSize: 12, color: Color(0xFF718078))),
                ],
              ]),
              const SizedBox(height: 12),
              _section([
                const SizedBox(height: 8),
                const Text('Thông tin khách hàng',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _nameController,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Họ và tên',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.person_outline),
                  ),
                  validator: (value) => value == null || value.trim().isEmpty
                      ? 'Vui lòng nhập họ và tên'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Số điện thoại',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.phone_outlined),
                  ),
                  validator: (value) {
                    final phone = value?.trim() ?? '';
                    if (phone.isEmpty) return 'Vui lòng nhập số điện thoại';
                    if (!RegExp(r'^[0-9+ ]{9,15}$').hasMatch(phone)) {
                      return 'Số điện thoại không hợp lệ';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _emailController,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.done,
                  decoration: const InputDecoration(
                    labelText: 'Email (không bắt buộc)',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.mail_outline),
                  ),
                  validator: (value) {
                    final email = value?.trim() ?? '';
                    if (email.isNotEmpty && !email.contains('@')) {
                      return 'Email không hợp lệ';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 14),
                if (widget.flashSaleItem != null)
                  Text('Giá Flash Sale: ${_money(unitPrice)}/người'),
                Text('Tổng thanh toán: ${_money(total)}',
                    style: const TextStyle(
                        color: Color(0xFF4E7567),
                        fontSize: 17,
                        fontWeight: FontWeight.w800)),
                const SizedBox(height: 14),
                DropdownButtonFormField<BookingPayment>(
                  initialValue: _payment,
                  decoration: const InputDecoration(
                    border: OutlineInputBorder(),
                    labelText: 'Phương thức thanh toán',
                  ),
                  items: const [
                    DropdownMenuItem(
                        value: BookingPayment.payos,
                        child: Text('VietQR (PayOS)')),
                    DropdownMenuItem(
                        value: BookingPayment.vnpay,
                        child: Text('VNPay Sandbox')),
                  ],
                  onChanged: _loading
                      ? null
                      : (value) {
                          if (value != null) setState(() => _payment = value);
                        },
                ),
                const SizedBox(height: 14),
              ]),
            ])
          ],
        ),
      ),
    );
  }

  int get _availableSlots {
    final remaining = _schedule?.remainingSlots ?? 0;
    final offerSlots = widget.flashSaleItem?.remainingSlots;
    return offerSlots != null && offerSlots < remaining
        ? offerSlots
        : remaining;
  }

  Widget _section(List<Widget> children) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE6EBE7))),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start, children: children),
      );

  String _shortTime(String value) =>
      value.length >= 5 ? value.substring(0, 5) : value;

  Widget _counter(
          String label, int price, int value, ValueChanged<int> onChanged) =>
      Row(children: [
        Expanded(
            child: Text('$label · ${_money(price)}/vé',
                style: const TextStyle(fontSize: 13))),
        IconButton(
            onPressed: _loading || value <= (label == 'Người lớn' ? 1 : 0)
                ? null
                : () => onChanged(value - 1),
            icon: const Icon(Icons.remove_circle_outline)),
        Text('$value'),
        IconButton(
            onPressed: _loading ||
                    (_schedule != null &&
                        _adults + _childCount >= _availableSlots)
                ? null
                : () => onChanged(value + 1),
            icon: const Icon(Icons.add_circle_outline)),
      ]);

  Future<void> _submit() async {
    if (_loading || _schedule == null) return;
    if (!_formKey.currentState!.validate()) return;
    if (_adults < 1 || _adults + _childCount > _schedule!.remainingSlots) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Cần ít nhất 1 người lớn và số khách không vượt quá số chỗ còn lại.')));
      return;
    }
    final offer = widget.flashSaleItem;
    if (offer != null && _adults + _childCount > offer.remainingSlots) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Flash Sale chỉ còn ${offer.remainingSlots} suất.')));
      return;
    }

    setState(() => _loading = true);
    final payment = _payment;
    try {
      final result = await CreateBookingUseCase(widget.repository)(
          BookingRequest(
              tourId: widget.tour.id,
              campaignItemId: offer?.id,
              payment: payment,
              scheduleId: _schedule!.id,
              adults: _adults,
              children: _childCount,
              name: _nameController.text.trim(),
              phone: _phoneController.text.trim(),
              email: _emailController.text.trim(),
              pickupLocation: 'Trung tâm Đà Nẵng'));
      if (mounted) {
        Navigator.pushReplacement(
            context,
            MaterialPageRoute<void>(
                builder: (_) => payment == BookingPayment.vnpay
                    ? VNPayPaymentPage(
                        booking: result, repository: widget.repository)
                    : PaymentPage(
                        booking: result, repository: widget.repository)));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _money(int value) =>
      '${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')} đ';
}
