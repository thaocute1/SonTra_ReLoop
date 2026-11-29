import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/vendor/data/map_place_repository.dart';

void main() {
  test('reverse lookup selects nearby Vietnamese name and caches the result',
      () async {
    var requests = 0;
    final places = MapPlaceRepository(client: MockClient((request) async {
      requests++;
      expect(request.url.queryParameters['lat'], '16.1189286');
      expect(request.url.queryParameters['accept-language'], 'vi');
      expect(request.headers['user-agent'], contains('SonTraReLoop'));
      return http.Response.bytes(
          utf8.encode(jsonEncode({
            'lat': '16.1189286',
            'lon': '108.2720036',
            'category': 'tourism',
            'name': 'Ban Co Peak',
            'namedetails': {'name:vi': 'Đỉnh Bàn Cờ'},
          })),
          200);
    }));
    expect(await places.getPlaceName(16.1189286, 108.2720036), 'Đỉnh Bàn Cờ');
    expect(await places.getPlaceName(16.1189286, 108.2720036), 'Đỉnh Bàn Cờ');
    expect(requests, 1);
  });

  test('reverse lookup does not apply a distant name to an unnamed point',
      () async {
    final places = MapPlaceRepository(
        client: MockClient((_) async => http.Response(
            jsonEncode({
              'lat': '16.15',
              'lon': '108.3',
              'name': 'Distant place',
              'category': 'tourism',
            }),
            200)));
    expect(await places.getPlaceName(16.101, 108.251), isNull);
  });
}
