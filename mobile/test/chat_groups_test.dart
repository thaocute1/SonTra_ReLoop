import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/guide/pages/chat_groups_page.dart';
import 'package:son_tra_trail_quest/guide/pages/schedule_chat_page.dart';

void main() {
  testWidgets('group list opens chat directly without opening tour',
      (tester) async {
    final paths = <String>[];
    final client = MockClient((request) async {
      paths.add(request.url.path);
      if (request.url.path.endsWith('/chat/groups/')) {
        return http.Response(
            jsonEncode({
              'data': [
                {
                  'schedule_id': 42,
                  'title': 'Son Tra morning',
                  'departure_date': '2026-12-01',
                  'start_time': '06:00:00',
                  'last_message': 'See you tomorrow',
                }
              ]
            }),
            200);
      }
      return http.Response(
          jsonEncode({
            'data': {'title': 'Son Tra morning', 'messages': []}
          }),
          200);
    });
    await tester.pumpWidget(MaterialApp(home: ChatGroupsPage(client: client)));
    await tester.pumpAndSettle();
    expect(find.textContaining('See you tomorrow'), findsOneWidget);
    await tester.tap(find.text('Son Tra morning'));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<ScheduleChatPage>(find.byType(ScheduleChatPage))
            .scheduleId,
        42);
    expect(
        paths, ['/api/v1/tours/chat/groups/', '/api/v1/tours/field/42/chat/']);
    await tester.pumpWidget(const SizedBox());
    client.close();
  });
}
