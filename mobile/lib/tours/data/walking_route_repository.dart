import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/constants/app_config.dart';

class WalkingRouteRepository {
  const WalkingRouteRepository({this.client});
  final http.Client? client;

  Future<List<List<double>>> getRoute(List<List<double>> points) async {
    final data = await getRouteDetails(points);
    final coordinates = data['coordinates'] as List;
    return coordinates
        .map<List<double>>((point) =>
            [(point[0] as num).toDouble(), (point[1] as num).toDouble()])
        .toList();
  }

  Future<Map<String, dynamic>> getRouteDetails(
      List<List<double>> points) async {
    final uri = Uri.parse('${Appconfig.toursBaseUrl}/walking-route/')
        .replace(queryParameters: {'points': jsonEncode(points)});
    final response = await (client?.get ?? http.get)(uri)
        .timeout(const Duration(seconds: 18));
    if (response.statusCode != 200) {
      throw Exception(
          'Chưa tìm được đường đi bộ. Hãy thử lại hoặc kiểm tra vị trí checkpoint.');
    }
    final body = jsonDecode(utf8.decode(response.bodyBytes));
    final coordinates = body['data']['coordinates'];
    if (coordinates is! List || coordinates.length < 2) {
      throw Exception('Không có dữ liệu đường đi bộ.');
    }
    return Map<String, dynamic>.from(body['data'] as Map);
  }
}
