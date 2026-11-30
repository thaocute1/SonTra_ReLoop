import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';

class ProfileRepository {
  const ProfileRepository({http.Client? client}) : _client = client;

  final http.Client? _client;

  Future<String> reviewTrip(
    Map<String, dynamic> booking, {
    required int tourRating,
    required int guideRating,
    required String comment,
    bool edit = false,
  }) async {
    final url = '${Appconfig.toursBaseUrl}/${booking['tour_id']}/reviews/'
        '${edit ? '${booking['review_id']}/' : ''}';
    final send =
        edit ? (_client?.patch ?? http.patch) : (_client?.post ?? http.post);
    final response = await send(Uri.parse(url),
        headers: AuthSession.headers,
        body: jsonEncode({
          'order_vendor_id': booking['id'],
          'tour_rating': tourRating,
          if (booking['has_guide'] == true) 'guide_rating': guideRating,
          'comment': comment.trim(),
        })).timeout(const Duration(seconds: 20));
    final body = jsonDecode(utf8.decode(response.bodyBytes));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(body is Map
          ? '${body['message'] ?? body['detail'] ?? body['error'] ?? 'Không thể gửi đánh giá.'}'
          : 'Không thể gửi đánh giá.');
    }
    AuthSession.notifyPointsChanged();
    return body is Map && body['message'] is String
        ? body['message'] as String
        : 'Đã gửi đánh giá.';
  }

  Future<Map<String, dynamic>> getProfile() async {
    final response = await (_client?.get ?? http.get)(
      Uri.parse(Appconfig.profileUrl),
      headers: AuthSession.headers,
    ).timeout(const Duration(seconds: 15));
    return _profile(response);
  }

  Future<Map<String, dynamic>> uploadAvatar(
      List<int> bytes, String filename) async {
    final request = http.MultipartRequest(
        'PATCH', Uri.parse(Appconfig.profileUrl))
      ..headers.addAll(Map.of(AuthSession.headers)..remove('Content-Type'))
      ..files.add(
          http.MultipartFile.fromBytes('avatar', bytes, filename: filename));
    final client = _client ?? http.Client();
    try {
      final response =
          await http.Response.fromStream(await client.send(request))
              .timeout(const Duration(seconds: 30));
      return _profile(response);
    } finally {
      if (_client == null) client.close();
    }
  }

  Map<String, dynamic> _profile(http.Response response) {
    dynamic body;
    try {
      body = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      throw Exception('Phản hồi hồ sơ không hợp lệ. Vui lòng thử lại.');
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(body is Map
          ? '${body['avatar'] ?? body['error'] ?? body['detail'] ?? 'Không thể cập nhật hồ sơ.'}'
          : 'Không thể tải hồ sơ.');
    }
    final data = body is Map ? body['user'] ?? body : null;
    if (data is! Map) throw Exception('Dữ liệu hồ sơ không hợp lệ.');
    final user = Map<String, dynamic>.from(data);
    AuthSession.updateUser(user);
    return user;
  }

  Future<List<Map<String, dynamic>>> getBookings() async {
    final get = _client?.get ?? http.get;
    final response = await get(Uri.parse(Appconfig.myBookingsUrl),
            headers: AuthSession.headers)
        .timeout(const Duration(seconds: 15));
    _check(response);
    final body = jsonDecode(utf8.decode(response.bodyBytes));
    final data = body is Map ? body['data'] : body;
    return _maps(data);
  }

  Future<void> requestRefund(int bookingId, Map<String, String> details) async {
    final post = _client?.post ?? http.post;
    final response = await post(
            Uri.parse(Appconfig.refundRequestUrl(bookingId)),
            headers: AuthSession.headers,
            body: jsonEncode(details))
        .timeout(const Duration(seconds: 20));
    const fallback = 'Không thể gửi yêu cầu hoàn tiền. Vui lòng thử lại.';
    if (response.statusCode >= 500) throw Exception(fallback);
    final dynamic body;
    try {
      body = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      throw Exception(fallback);
    }
    if (response.statusCode >= 200 &&
        response.statusCode < 300 &&
        body is Map &&
        body['status'] == 'success') {
      return;
    }
    final error = body is Map ? body['error'] : null;
    final message = body is Map
        ? body['message'] ?? (error is Map ? error['detail'] : error)
        : null;
    throw Exception(message is String ? message : fallback);
  }

  Future<List<Map<String, dynamic>>> getVouchers() async {
    final response = await (_client?.get ?? http.get)(
            Uri.parse(Appconfig.vouchersUrl),
            headers: AuthSession.headers)
        .timeout(const Duration(seconds: 15));
    _check(response);
    final body = jsonDecode(utf8.decode(response.bodyBytes));
    final data = body is Map ? body['results'] : body;
    return _maps(data);
  }

  void _check(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Không thể tải dữ liệu hồ sơ.');
    }
  }

  List<Map<String, dynamic>> _maps(dynamic value) => value is List
      ? value.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
      : const [];
}
