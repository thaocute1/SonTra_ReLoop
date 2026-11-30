import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/profile/data/profile_repository.dart';

void main() {
  tearDown(AuthSession.clear);

  test('avatar upload sends authenticated multipart PATCH and syncs profile',
      () async {
    AuthSession.accessToken = 'access';
    final repository = ProfileRepository(client: MockClient((request) async {
      expect(request.method, 'PATCH');
      expect(request.url.path, '/api/v1/accounts/me/');
      expect(request.headers['Authorization'], 'Bearer access');
      expect(
          request.headers['content-type'], startsWith('multipart/form-data'));
      expect(request.body, contains('name="avatar"'));
      return http.Response.bytes(
          utf8.encode(jsonEncode({
            'user': {
              'name': 'Thảo',
              'avatar_url': '/media/avatars/new.jpg',
              'role': 'customer'
            }
          })),
          200);
    }));
    await repository.uploadAvatar([1, 2, 3], 'photo.jpg');
    expect(AuthSession.userName, 'Thảo');
    expect(AuthSession.avatarUrl, '/media/avatars/new.jpg');
  });

  test('failed upload preserves current avatar', () async {
    AuthSession.avatarUrl = '/media/old.jpg';
    final repository = ProfileRepository(
        client: MockClient(
            (_) async => http.Response('{"avatar":["Invalid image"]}', 400)));
    await expectLater(repository.uploadAvatar([1], 'bad.jpg'), throwsException);
    expect(AuthSession.avatarUrl, '/media/old.jpg');
  });
}
