import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/vendor/pages/checkpoint_map_picker.dart';
import 'package:son_tra_trail_quest/vendor/pages/vendor_route_editor.dart';
import 'package:son_tra_trail_quest/vendor/domain/vendor_repository.dart';
import 'package:son_tra_trail_quest/vendor/data/map_place_repository.dart';

class TestPlaces extends MapPlaceRepository {
  const TestPlaces([this.name]);
  final String? name;
  @override
  Future<String?> getPlaceName(double latitude, double longitude) async => name;
}

void main() {
  testWidgets('named map point fills station name and map stays in Son Tra',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(
        home: CheckpointMapPicker(places: TestPlaces('Đỉnh Bàn Cờ'))));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<FloatingActionButton>(find.byWidgetPredicate((widget) =>
                widget is FloatingActionButton && widget.tooltip == 'Thu nhỏ'))
            .onPressed,
        isNull);
    await tester
        .tapAt(tester.getCenter(find.byKey(const ValueKey('checkpoint-map'))));
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<TextFormField>(find.byType(TextFormField))
            .controller!
            .text,
        'Đỉnh Bàn Cờ');
    await tester.drag(find.byKey(const ValueKey('checkpoint-map')),
        const Offset(20000, 20000));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('map tap returns selected coordinates without coordinate fields',
      (tester) async {
    VendorRecord? result;
    await tester.pumpWidget(MaterialApp(
        home: Builder(
            builder: (context) => Scaffold(
                  body: TextButton(
                      onPressed: () async {
                        result = await Navigator.push<VendorRecord>(
                            context,
                            MaterialPageRoute(
                                builder: (_) => const CheckpointMapPicker(
                                    places: TestPlaces())));
                      },
                      child: const Text('Open')),
                ))));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(find.text('Vĩ độ'), findsNothing);
    expect(find.text('Kinh độ'), findsNothing);
    await tester.enterText(find.byType(TextFormField), 'Trạm mới');
    await tester.tap(find.text('Lưu trạm'));
    await tester.pump();
    expect(result, isNull);
    expect(find.text('Hãy chạm bản đồ để chọn vị trí trạm.'), findsOneWidget);
    await tester
        .tapAt(tester.getCenter(find.byKey(const ValueKey('checkpoint-map'))));
    await tester.pump();
    await tester.tap(find.text('Lưu trạm'));
    await tester.pumpAndSettle();
    expect(result?['name'], 'Trạm mới');
    expect(result?['lat'], closeTo(16.1105, 0.00001));
    expect(result?['lng'], closeTo(108.2610, 0.00001));
    expect(result?['radius_tolerance_m'], 30);
  });

  testWidgets('suggested route applies four ordered editable checkpoints',
      (tester) async {
    List<VendorRecord>? result;
    await tester.pumpWidget(MaterialApp(
        home: Builder(
            builder: (context) => Scaffold(
                  body: TextButton(
                      onPressed: () async {
                        result = await Navigator.push<List<VendorRecord>>(
                            context,
                            MaterialPageRoute(
                                builder: (_) => const VendorRouteEditor()));
                      },
                      child: const Text('Open')),
                ))));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tự động chọn tuyến gợi ý'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Áp dụng tuyến gợi ý'));
    await tester.tap(find.text('Áp dụng tuyến gợi ý'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
        find.text('Tiếp tục • Chuyến khởi hành'), 150,
        scrollable: find
            .descendant(
                of: find.byType(ListView), matching: find.byType(Scrollable))
            .first);
    await tester.tap(find.text('Tiếp tục • Chuyến khởi hành'));
    await tester.pumpAndSettle();
    expect(result, hasLength(4));
    expect(result!.map((p) => p['order_index']), [1, 2, 3, 4]);
    expect(result!.last['lat'], 16.1215);
  });
}
