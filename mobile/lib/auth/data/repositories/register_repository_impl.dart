import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../../../core/constants/app_config.dart';
import '../../domain/entities/register_credentials.dart';
import '../../domain/repositories/register_repository.dart';

class RegisterRepositoryImpl implements RegisterRepository {
  const RegisterRepositoryImpl({http.Client? client}) : _client = client;

  final http.Client? _client;

  @override
  Future<void> register(RegisterCredentials credentials) async {
    late final http.Response response;
    try {
      final post = _client?.post ?? http.post;
      response = await post(
        Uri.parse(Appconfig.registerUrl),
        headers: const {'Content-Type': 'application/json'},
        body: jsonEncode({
          'name': credentials.fullName,
          'email': credentials.email,
          'password': credentials.password,
          'phone':
              credentials.phone.trim().replaceAll(RegExp(r'[\s\-\.\(\)]'), ''),
        }),
      ).timeout(const Duration(seconds: 15));
    } on TimeoutException {
      throw Exception(
        'Không thể kết nối máy chủ. Hãy kiểm tra backend đang chạy ở cổng 8000.',
      );
    } on SocketException {
      throw Exception(
        'Không thể kết nối máy chủ. Hãy kiểm tra backend và kết nối mạng.',
      );
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(_errorMessage(response));
    }
  }

  String _errorMessage(http.Response response) {
    try {
      final body = jsonDecode(utf8.decode(response.bodyBytes));
      if (body is Map<String, dynamic>) {
        final message = _findMessage(body['error'] ?? body);
        if (message != null) return message;
      }
    } on FormatException {
      return response.reasonPhrase ?? 'Đăng ký thất bại.';
    }
    return response.reasonPhrase ?? 'Đăng ký thất bại.';
  }

  String? _findMessage(dynamic value) {
    if (value is String && value.isNotEmpty) return value;
    if (value is Map) {
      for (final item in value.values) {
        final message = _findMessage(item);
        if (message != null) return message;
      }
    }
    if (value is Iterable) {
      for (final item in value) {
        final message = _findMessage(item);
        if (message != null) return message;
      }
    }
    return null;
  }
}
