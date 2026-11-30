import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/guide/pages/schedule_chat_page.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/pages/tour_vendor_link.dart';
import 'package:son_tra_trail_quest/profile/pages/trip_review_page.dart';
import 'package:son_tra_trail_quest/profile/data/profile_repository.dart';

void main() {
  testWidgets('group sender opens their public profile', (tester) async {
    final client = MockClient((_) async => http.Response(
        jsonEncode({
          'data': {
            'title': 'Group',
            'messages': [
              {
                'id': 1,
                'sender_name': 'Lan',
                'sender': {'id': 2, 'name': 'Lan', 'role': 'guide'},
                'content': 'Hello group',
                'is_mine': false,
              }
            ],
          }
        }),
        200));
    await tester.pumpWidget(
        MaterialApp(home: ScheduleChatPage(scheduleId: 1, client: client)));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lan'));
    await tester.pumpAndSettle();
    expect(find.text('Hướng dẫn viên'), findsOneWidget);
    expect(find.text('Hello group'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    client.close();
  });

  testWidgets('vendor name opens company details', (tester) async {
    final tour = Tour.fromJson({
      'id': 1,
      'vendor_name': 'Green Tours',
      'vendor_phone': '0901234567',
      'vendor_email': 'contact@example.com',
      'vendor_verified': true,
      'vendor_rating': 4.8,
      'vendor_total_reviews': 12
    });
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: TourVendorLink(tour: tour))));
    await tester.tap(find.text('Đăng bởi: Green Tours'));
    await tester.pumpAndSettle();
    expect(find.text('Green Tours'), findsOneWidget);
    expect(find.text('0901234567'), findsOneWidget);
    expect(find.text('Đã được phê duyệt'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('review sends separate guide rating for the selected booking',
      (tester) async {
    Map? payload;
    final repository = ProfileRepository(client: MockClient((request) async {
      expect(request.url.path, '/api/v1/tours/7/reviews/');
      payload = jsonDecode(request.body) as Map;
      return http.Response('{"message":"Saved"}', 201);
    }));
    await tester.pumpWidget(MaterialApp(
        home: TripReviewPage(repository: repository, booking: const {
      'id': 9,
      'tour_id': 7,
      'has_guide': true,
      'guide_name': 'Lan'
    })));
    await tester.tap(find.byTooltip('Trải nghiệm tour: 4 sao'));
    await tester.tap(find.byTooltip('Hướng dẫn viên: 5 sao'));
    await tester.enterText(find.byType(TextFormField), 'Huong dan rat chu dao');
    await tester.ensureVisible(find.text('Gửi đánh giá'));
    await tester.tap(find.text('Gửi đánh giá'));
    await tester.pumpAndSettle();
    expect(payload?['order_vendor_id'], 9);
    expect(payload?['tour_rating'], 4);
    expect(payload?['guide_rating'], 5);
    expect(payload?.containsKey('guide_id'), false);
  });
}
