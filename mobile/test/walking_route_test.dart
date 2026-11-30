import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/tours/data/walking_route_repository.dart';
import 'package:son_tra_trail_quest/guide/pages/trip_map.dart';

void main() {
  testWidgets('map draws routed bends instead of a checkpoint chord',
      (tester) async {
    final repository =
        WalkingRouteRepository(client: MockClient((request) async {
      expect(request.url.path, '/api/v1/tours/walking-route/');
      expect(jsonDecode(request.url.queryParameters['points']!), [
        [16.1, 108.25],
        [16.11, 108.27]
      ]);
      return http.Response(
          jsonEncode({
            'data': {
              'coordinates': [
                [16.1, 108.25],
                [16.105, 108.255],
                [16.108, 108.26],
                [16.11, 108.27]
              ]
            }
          }),
          200);
    }));
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: TripMap.preview(
      repository: repository,
      checkpoints: const [
        {'latitude': 16.1, 'longitude': 108.25},
        {'latitude': 16.11, 'longitude': 108.27}
      ],
    ))));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.byWidgetPredicate((widget) =>
        widget is CustomPaint &&
        widget.painter.runtimeType.toString() == '_RoutePainter'));
    expect((paint.painter as dynamic).points.length, 4);
    expect(find.text('Lộ trình đi bộ theo OpenStreetMap'), findsOneWidget);
    expect(find.byType(CircleAvatar), findsNWidgets(2));
  });

  testWidgets(
      'routing failure keeps markers without drawing a straight fallback',
      (tester) async {
    final repository = WalkingRouteRepository(
        client: MockClient((_) async => http.Response('{}', 503)));
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: TripMap.preview(
      repository: repository,
      checkpoints: const [
        {'latitude': 16.1, 'longitude': 108.25},
        {'latitude': 16.11, 'longitude': 108.27}
      ],
    ))));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.byWidgetPredicate((widget) =>
        widget is CustomPaint &&
        widget.painter.runtimeType.toString() == '_RoutePainter'));
    expect((paint.painter as dynamic).points, isEmpty);
    expect(find.text('Thử lại'), findsWidgets);
    expect(find.byType(CircleAvatar), findsNWidgets(2));
  });
}
