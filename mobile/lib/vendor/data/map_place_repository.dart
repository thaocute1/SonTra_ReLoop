import 'dart:convert';
import 'dart:math' as math;
import 'package:http/http.dart' as http;

class MapPlaceRepository {
  const MapPlaceRepository({http.Client? client}) : _client = client;
  final http.Client? _client;
  static final _cache = <String, String?>{};
  static Future<void> _queue = Future.value();
  static DateTime? _lastRequest;

  Future<String?> getPlaceName(double latitude, double longitude) {
    final key =
        '${latitude.toStringAsFixed(5)},${longitude.toStringAsFixed(5)}';
    if (_cache.containsKey(key)) return Future.value(_cache[key]);
    final result = _queue.then((_) async {
      final elapsed = DateTime.now().difference(_lastRequest ?? DateTime(2000));
      if (elapsed.inMilliseconds < 1100) {
        await Future<void>.delayed(
            Duration(milliseconds: 1100 - elapsed.inMilliseconds));
      }
      _lastRequest = DateTime.now();
      final uri = Uri.parse(const String.fromEnvironment('MAP_GEOCODING_URL',
              defaultValue: 'https://nominatim.osm.org/reverse'))
          .replace(queryParameters: {
        'format': 'jsonv2',
        'lat': '$latitude',
        'lon': '$longitude',
        'zoom': '18',
        'namedetails': '1',
        'accept-language': 'vi',
      });
      final response = await (_client?.get ?? http.get)(uri, headers: const {
        'User-Agent': 'SonTraReLoop/0.1 (trekking mobile)'
      }).timeout(const Duration(seconds: 10));
      if (response.statusCode != 200) {
        throw Exception('Không tra cứu được tên địa điểm.');
      }
      final data = jsonDecode(utf8.decode(response.bodyBytes));
      if (data is! Map) {
        throw const FormatException('Dữ liệu địa điểm không hợp lệ.');
      }
      final details = data['namedetails'];
      final raw = details is Map
          ? details['name:vi'] ?? details['name'] ?? data['name']
          : data['name'];
      final name = raw is String ? raw.trim() : '';
      final lat = double.tryParse('${data['lat']}');
      final lon = double.tryParse('${data['lon']}');
      final distance = lat == null || lon == null
          ? double.infinity
          : 111320 *
              math.sqrt(math.pow(lat - latitude, 2) +
                  math.pow(
                      (lon - longitude) * math.cos(latitude * math.pi / 180),
                      2));
      final value =
          name.isNotEmpty && distance <= 150 && data['category'] != 'boundary'
              ? name
              : null;
      if (_cache.length > 200) _cache.clear();
      _cache[key] = value;
      return value;
    });
    _queue = result.then<void>((_) {}, onError: (Object _, StackTrace __) {});
    return result;
  }
}
