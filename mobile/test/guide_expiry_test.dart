import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/guide/domain/trip.dart';

void main() {
  test('guide hides expired cached trips and keeps ongoing trips', () {
    final yesterday = DateTime.now()
        .subtract(const Duration(days: 1))
        .toIso8601String()
        .substring(0, 10);
    final tomorrow = DateTime.now()
        .add(const Duration(days: 1))
        .toIso8601String()
        .substring(0, 10);
    Trip trip(String date, String status) => Trip({
          'departure_date': date,
          'end_time': '10:30:00',
          'status': status,
          'cached': true,
        });
    expect(trip(yesterday, 'open').expiredForGuide, true);
    expect(trip(yesterday, 'completed').expiredForGuide, true);
    expect(trip(tomorrow, 'cancelled').expiredForGuide, true);
    expect(trip(yesterday, 'in_progress').expiredForGuide, false);
    expect(trip(yesterday, 'running').expiredForGuide, false);
    expect(trip(tomorrow, 'open').expiredForGuide, false);
  });
}
