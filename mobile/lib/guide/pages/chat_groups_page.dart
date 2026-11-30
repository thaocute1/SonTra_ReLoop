import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../profile/widgets/public_identity.dart';
import '../domain/trip.dart';
import 'schedule_chat_page.dart';

class ChatGroupsPage extends StatefulWidget {
  const ChatGroupsPage({super.key, this.client});
  final http.Client? client;
  @override
  State<ChatGroupsPage> createState() => _ChatGroupsPageState();
}

class _ChatGroupsPageState extends State<ChatGroupsPage> {
  late final _client = widget.client ?? http.Client();
  late Future<List<Json>> _groups = _load();
  String _query = '';

  Future<List<Json>> _load() async {
    final response = await _client
        .get(Uri.parse('${Appconfig.toursBaseUrl}/chat/groups/'),
            headers: AuthSession.headers)
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw Exception('Không thể tải nhóm chat. Vui lòng thử lại.');
    }
    return records(jsonDecode(utf8.decode(response.bodyBytes))['data']);
  }

  Future<void> _refresh() async {
    final future = _load();
    setState(() => _groups = future);
    try {
      await future;
    } catch (_) {}
  }

  @override
  void dispose() {
    if (widget.client == null) _client.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Tin nhắn'), actions: [
          IconButton(
              tooltip: 'Làm mới nhóm chat',
              onPressed: _refresh,
              icon: const Icon(Icons.refresh))
        ]),
        body: Column(children: [
          Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                  decoration: const InputDecoration(
                      hintText: 'Tìm nhóm chat',
                      prefixIcon: Icon(Icons.search),
                      border: OutlineInputBorder()),
                  onChanged: (value) =>
                      setState(() => _query = value.trim().toLowerCase()))),
          Expanded(
              child: FutureBuilder<List<Json>>(
                  future: _groups,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    if (snapshot.hasError) {
                      return Center(
                          child: TextButton(
                              onPressed: _refresh,
                              child: const Text(
                                  'Không tải được nhóm chat. Thử lại')));
                    }
                    final groups = (snapshot.data ?? [])
                        .where((group) =>
                            '${group['title']} ${group['departure_date']}'
                                .toLowerCase()
                                .contains(_query))
                        .toList();
                    return RefreshIndicator(
                        onRefresh: _refresh,
                        child: ListView(
                            physics: const AlwaysScrollableScrollPhysics(),
                            children: [
                              if (groups.isEmpty)
                                const Padding(
                                    padding: EdgeInsets.all(32),
                                    child: Text(
                                        'Chưa có nhóm chat phù hợp. Nhóm mở khi chuyến có khách đã thanh toán.')),
                              for (final group in groups)
                                ListTile(
                                  leading: IdentityAvatar(
                                      url: group['image_url'] as String?,
                                      radius: 26),
                                  title: Text(text(group['title']),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                          fontWeight: FontWeight.bold)),
                                  subtitle: Text(
                                      '${group['departure_date']} · ${text(group['start_time']).split(':').take(2).join(':')}\n'
                                      '${text(group['last_message']).isEmpty ? 'Bắt đầu trò chuyện với đoàn' : group['last_message']}',
                                      maxLines: 3,
                                      overflow: TextOverflow.ellipsis),
                                  isThreeLine: true,
                                  trailing: const Icon(Icons.chevron_right),
                                  onTap: () async {
                                    await Navigator.push(
                                        context,
                                        MaterialPageRoute(
                                            builder: (_) => ScheduleChatPage(
                                                scheduleId: integer(
                                                    group['schedule_id']),
                                                client: _client)));
                                    if (mounted) await _refresh();
                                  },
                                ),
                            ]));
                  })),
        ]),
      );
}
