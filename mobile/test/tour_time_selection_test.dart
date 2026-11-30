import 'package:flutter/material.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/tours/data/walking_route_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/booking/pages/booking_page.dart';
import 'package:son_tra_trail_quest/tours/pages/tour_detail_page.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/data/tour_repository.dart';

class _Tours extends TourRepositoryImpl {
  _Tours(this.tour);
  final Tour tour;
  @override
  Future<Tour> getTour(int id) async => tour;
}

void main() {
  testWidgets(
      'length uses walking route distance instead of stored checkpoint chord',
      (tester) async {
    final tour = Tour.fromJson({
      'id': 1,
      'route': {'total_distance_km': 3.8},
      'checkpoints': [
        {'order_index': 1, 'latitude': 16.1, 'longitude': 108.25},
        {'order_index': 2, 'latitude': 16.11, 'longitude': 108.27},
      ]
    });
    final walking = WalkingRouteRepository(
        client: MockClient((_) async => http.Response(
            jsonEncode({
              'data': {
                'coordinates': [
                  [16.1, 108.25],
                  [16.11, 108.27]
                ],
                'distance_km': 8.24
              }
            }),
            200)));
    await tester.pumpWidget(MaterialApp(
        home: TourDetailPage(
            tour: tour, repository: _Tours(tour), walkingRepository: walking)));
    await tester.pumpAndSettle();
    expect(find.text('8.24 km'), findsOneWidget);
    expect(find.text('3.8 km'), findsNothing);
    expect(find.text('Độ dài đi bộ'), findsOneWidget);
  });
  testWidgets('selected departure time survives navigation to booking',
      (tester) async {
    final tour = Tour.fromJson({
      'id': 1,
      'title': 'Multi-time tour',
      'schedules': [
        for (final (id, start, end) in [
          (11, '06:00:00', '09:00:00'),
          (12, '14:00:00', '17:00:00')
        ])
          {
            'id': id,
            'departure_date': '2099-12-01',
            'formatted_date': '01/12/2099',
            'start_time': start,
            'end_time': end,
            'remaining_slots': 5,
            'status': 'open',
            'price': 50000
          },
      ]
    });
    await tester.pumpWidget(MaterialApp(
        home: TourDetailPage(tour: tour, repository: _Tours(tour))));
    await tester.pumpAndSettle();
    final afternoon =
        find.widgetWithText(ChoiceChip, '01/12/2099\n14:00 – 17:00\nCòn 5 chỗ');
    await tester.ensureVisible(afternoon);
    await tester.tap(afternoon);
    await tester.pump();
    await tester.ensureVisible(find.text('Đặt tour ngay'));
    await tester.tap(find.text('Đặt tour ngay'));
    await tester.pumpAndSettle();
    expect(
        tester.widget<BookingPage>(find.byType(BookingPage)).initialScheduleId,
        '12');
    expect(
        tester
            .widget<DropdownButtonFormField<String>>(
                find.byType(DropdownButtonFormField<String>))
            .initialValue,
        '12');
    expect(tester.takeException(), isNull);
  });
}
