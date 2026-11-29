class FlashSaleSession {
  const FlashSaleSession(
      {required this.countdown,
      required this.isLive,
      required this.items,
      this.boundary,
      this.startsAt,
      this.endsAt,
      this.id = 0,
      this.name = '',
      this.ended = false});

  factory FlashSaleSession.fromJson(Map<String, dynamic> json) {
    final isLive = json['is_live'] == true;
    return FlashSaleSession(
      id: _int(json['id']),
      name: '${json['session_name'] ?? ''}',
      ended: json['is_ended'] == true || json['status'] == 'ended',
      startsAt: DateTime.tryParse('${json['start_time']}'),
      endsAt: DateTime.tryParse('${json['end_time']}'),
      countdown: _int(json['time_remaining_seconds']),
      isLive: isLive,
      boundary:
          DateTime.tryParse('${json[isLive ? 'end_time' : 'start_time']}'),
      items: (json['items'] as List? ?? const [])
          .whereType<Map>()
          .map(
              (item) => FlashSaleItem.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
    );
  }

  final int countdown;
  final int id;
  final String name;
  final bool ended;
  final bool isLive;
  final DateTime? boundary;
  final DateTime? startsAt;
  final DateTime? endsAt;
  final List<FlashSaleItem> items;

  static int _int(dynamic value) =>
      value is num ? value.toInt() : int.tryParse('$value') ?? 0;
}

class FlashSaleItem {
  const FlashSaleItem({
    required this.id,
    required this.tourId,
    required this.title,
    required this.imageUrl,
    required this.originalPrice,
    required this.promoPrice,
    required this.discount,
    required this.remainingSlots,
    this.durationHours,
    this.tourType = 'individual',
  });

  factory FlashSaleItem.fromJson(Map<String, dynamic> json) => FlashSaleItem(
        durationHours: _finiteNumber(json['tour_duration'])?.toDouble(),
        id: _int(json['id']),
        tourType: '${json['tour_type'] ?? 'individual'}',
        tourId: _int(json['tour_id']),
        title: '${json['tour_title'] ?? 'Tour trekking'}',
        imageUrl: '${json['tour_cover_image'] ?? ''}',
        originalPrice: _int(json['original_price']),
        promoPrice: _int(json['promo_price']),
        discount: _int(json['discount_percent']),
        remainingSlots: _int(json['remaining_slots']),
      );

  final int id;
  final int tourId;
  final String tourType;
  String get tourTypeLabel =>
      const {
        'individual': 'Cá nhân',
        'family': 'Gia đình',
        'corporate': 'Doanh nghiệp',
      }[tourType] ??
      'Cá nhân';
  final String title;
  final String imageUrl;
  final int originalPrice;
  final int promoPrice;
  final int discount;
  final int remainingSlots;
  final double? durationHours;

  static int _int(dynamic value) => _finiteNumber(value)?.toInt() ?? 0;

  static num? _finiteNumber(Object? value) {
    final number = value is num ? value : num.tryParse('$value');
    return number != null && number.isFinite ? number : null;
  }
}
