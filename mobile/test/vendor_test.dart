import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/vendor/data/vendor_repository_impl.dart';
import 'package:son_tra_trail_quest/vendor/domain/vendor_repository.dart';
import 'package:son_tra_trail_quest/vendor/pages/vendor_portal_page.dart';
import 'package:son_tra_trail_quest/vendor/pages/vendor_guide_detail_page.dart';

class FakeVendorRepository implements VendorRepository {
  final calls = <String>[];
  VendorRecord? createdTour;
  @override
  void close() {}
  @override
  Future<dynamic> request(String path,
      {String method = 'GET',
      VendorRecord? body,
      Map<String, String>? query}) async {
    calls.add('$method $path');
    if (path == 'vendors/tours/' && method == 'POST') {
      createdTour = body;
      return {};
    }
    if (path == 'vendors/guides/') {
      return [
        {
          'id': 7,
          'name': 'Guide Thanh',
          'email': 'thanh@test.vn',
          'status': 'active'
        }
      ];
    }
    if (path == 'vendors/guides/7/') {
      if (method == 'DELETE') return {};
      return {
        'id': 7,
        'name': 'Guide Thanh',
        'email': 'thanh@test.vn',
        'status': 'active',
        'license_number': 'HDV-123',
        'experience_years': 3,
        'languages': ['Tiếng Việt']
      };
    }
    if (path == 'vendors/dashboard/') {
      return {
        'vendor_info': {'brand_name': 'Sơn Trà Travel'},
        'metrics': {'monthly_revenue': 1000000, 'total_bookings': 4},
        'recent_bookings': [
          {'id': 'ORD-OLD', 'customer_name': 'Lan', 'status_label': 'Xác nhận'},
          {
            'id': 'legacy',
            'order_code': 'ORD-NEW',
            'customer_name': 'An',
            'status_label': 'Xác nhận'
          },
          {'customer_name': 'Bình', 'status_label': 'Đã hủy'},
        ],
        'reconciliation': {
          'summary': {'vendor_net_amount': 850000}
        }
      };
    }
    if (path == 'vendors/bookings/') {
      return {
        'bookings': [
          {
            'id': '42',
            'order_code': 'ORD-42',
            'customer_name': 'Lan',
            'experience_name': 'Bàn Cờ',
            'booking_date': '29/11/2026',
            'time_slot': '06:00 - 10:30',
            'guests_label': '2 người lớn',
            'total_price_formatted': '900.000 đ',
            'status_label': 'Chờ xác nhận',
            'payment_status_label': 'Đã thanh toán'
          }
        ]
      };
    }
    return {};
  }
}

void main() {
  testWidgets('creating a tour assigns the chosen guide to its first departure',
      (tester) async {
    final api = FakeVendorRepository();
    await tester.pumpWidget(
        MaterialApp(home: VendorPortalPage(onLogout: () {}, repository: api)));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Trải nghiệm').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tạo trải nghiệm'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('title')), 'Tour test');
    await tester.enterText(
        find.byKey(const ValueKey('description')), 'Mô tả tour test');
    await tester.tap(find.text('Lưu'));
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
    expect(find.text('Guide Thanh (thanh@test.vn)'), findsOneWidget);
    await tester.enterText(
        find.byKey(const ValueKey('departure_date')), '2027-01-10');
    await tester.tap(find.text('Lưu'));
    await tester.pumpAndSettle();
    expect(api.createdTour?['initial_schedule']['guide_id'], 7);
    expect(
        api.createdTour?['initial_schedule']['departure_date'], '2027-01-10');
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('guide details show profile and delete only after confirmation',
      (tester) async {
    final api = FakeVendorRepository();
    bool? deleted;
    await tester.pumpWidget(MaterialApp(
        home: Builder(
            builder: (context) => Scaffold(
                    body: TextButton(
                  onPressed: () async => deleted = await Navigator.push<bool>(
                      context,
                      MaterialPageRoute(
                          builder: (_) =>
                              VendorGuideDetailPage(api: api, guideId: '7'))),
                  child: const Text('Open'),
                )))));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(find.text('Guide Thanh'), findsOneWidget);
    expect(find.text('HDV-123'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Xóa hướng dẫn viên'), 150);
    await tester.tap(find.text('Xóa hướng dẫn viên'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Giữ lại'));
    await tester.pumpAndSettle();
    expect(api.calls, isNot(contains('DELETE vendors/guides/7/')));
    await tester.tap(find.text('Xóa hướng dẫn viên'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Xóa'));
    await tester.pumpAndSettle();
    expect(api.calls, contains('DELETE vendors/guides/7/'));
    expect(deleted, isTrue);
  });

  testWidgets(
      'recent bookings read canonical and legacy order codes without null',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
        home: VendorPortalPage(
            onLogout: () {}, repository: FakeVendorRepository())));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Chưa có mã đơn'), 150,
        scrollable: find
            .descendant(
                of: find.byType(ListView), matching: find.byType(Scrollable))
            .first);
    expect(find.text('#ORD-OLD'), findsOneWidget);
    expect(find.text('#ORD-NEW'), findsOneWidget);
    expect(find.text('#null'), findsNothing);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('vendor can choose corporate or family when creating a tour',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
        home: VendorPortalPage(
            onLogout: () {}, repository: FakeVendorRepository())));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Trải nghiệm').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tạo trải nghiệm'));
    await tester.pumpAndSettle();
    final type = find.byWidgetPredicate((widget) =>
        widget is DropdownButtonFormField<String> &&
        widget.decoration.labelText == 'Hình thức tham gia');
    expect(tester.widget<DropdownButtonFormField<String>>(type).initialValue,
        'individual');
    await tester.ensureVisible(type);
    await tester.tap(type);
    await tester.pumpAndSettle();
    expect(find.text('Gia đình'), findsOneWidget);
    await tester.tap(find.text('Doanh nghiệp').last);
    await tester.pumpAndSettle();
    expect(find.text('Doanh nghiệp'), findsOneWidget);
    await tester.tap(find.text('Hủy'));
    await tester.pumpAndSettle();
    await tester.pumpWidget(const SizedBox());
  });

  tearDown(AuthSession.clear);
  test('expired vendor JWT is refreshed and original request retried once',
      () async {
    AuthSession.userRole = 'vendor_admin';
    AuthSession.accessToken = 'old-access';
    AuthSession.refreshToken = 'valid-refresh';
    var requests = 0;
    final api = VendorRepositoryImpl(client: MockClient((req) async {
      requests++;
      if (req.url.path.endsWith('/token/refresh/')) {
        expect(jsonDecode(req.body)['refresh'], 'valid-refresh');
        return http.Response(jsonEncode({'access': 'new-access'}), 200);
      }
      if (req.headers['authorization'] == 'Bearer old-access') {
        return http.Response('{}', 401);
      }
      expect(req.headers['authorization'], 'Bearer new-access');
      return http.Response(jsonEncode({'data': []}), 200);
    }));
    addTearDown(api.close);
    expect(await api.request('vendors/guides/'), isEmpty);
    expect(requests, 3);
  });
  test('public registration does not send an existing customer token',
      () async {
    AuthSession.userRole = 'customer';
    AuthSession.accessToken = 'customer-token';
    final api = VendorRepositoryImpl(client: MockClient((req) async {
      expect(req.headers.containsKey('authorization'), isFalse);
      return http.Response(
          jsonEncode({
            'data': {'status': 'pending_approval'}
          }),
          201);
    }));
    addTearDown(api.close);
    expect(
        await api.request('vendors/register/',
            method: 'POST', body: {'brand_name': 'New partner'}),
        {'status': 'pending_approval'});
  });
  test('bearer authentication and encoded filters', () async {
    AuthSession.userRole = 'vendor_admin';
    AuthSession.accessToken = 'vendor-token';
    final api = VendorRepositoryImpl(client: MockClient((req) async {
      expect(req.headers['authorization'], 'Bearer vendor-token');
      expect(req.url.queryParameters['search'], 'Sơn Trà & biển');
      expect(req.url.queryParameters.containsKey('vendor_id'), isFalse);
      return http.Response(
          jsonEncode({
            'data': {'bookings': []}
          }),
          200);
    }));
    addTearDown(api.close);
    expect(
        await api
            .request('vendors/bookings/', query: {'search': 'Sơn Trà & biển'}),
        {'bookings': []});
  });
  test('customer cannot call vendor API', () async {
    AuthSession.userRole = 'customer';
    final api = VendorRepositoryImpl(
        client: MockClient((_) async => throw StateError('Must not send')));
    addTearDown(api.close);
    await expectLater(api.request('vendors/dashboard/'), throwsException);
  });
  test('validation errors surface without retrying mutations', () async {
    AuthSession.userRole = 'vendor_admin';
    var sent = 0;
    final api = VendorRepositoryImpl(client: MockClient((_) async {
      sent++;
      return http.Response(
          jsonEncode({
            'errors': {
              'email': ['Already exists']
            }
          }),
          400);
    }));
    addTearDown(api.close);
    await expectLater(
        api.request('vendors/guides/',
            method: 'POST', body: {'email': 'used@example.com'}),
        throwsA(predicate((e) => '$e'.contains('Already exists'))));
    expect(sent, 1);
  });
  testWidgets('dashboard and booking status confirmation', (tester) async {
    final api = FakeVendorRepository();
    await tester.pumpWidget(
        MaterialApp(home: VendorPortalPage(onLogout: () {}, repository: api)));
    await tester.pumpAndSettle();
    expect(find.text('Sơn Trà Travel'), findsOneWidget);
    expect(find.text('1.000.000 đ'), findsOneWidget);
    await tester.tap(find.descendant(
        of: find.byType(NavigationBar), matching: find.text('Đơn đặt')));
    await tester.pumpAndSettle();
    expect(find.text('#ORD-42 • Lan'), findsOneWidget);
    expect(find.textContaining('29/11/2026 • 06:00 - 10:30'), findsOneWidget);
    expect(find.textContaining('null'), findsNothing);
    await tester.tap(find.byType(PopupMenuButton<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Xác nhận'));
    await tester.pumpAndSettle();
    expect(api.calls, isNot(contains('PATCH vendors/bookings/42/status/')));
    await tester.tap(find.widgetWithText(FilledButton, 'Xác nhận'));
    await tester.pumpAndSettle();
    expect(api.calls, contains('PATCH vendors/bookings/42/status/'));
    await tester.pumpWidget(const SizedBox());
  });
}
