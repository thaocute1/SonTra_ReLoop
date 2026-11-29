import 'package:flutter/material.dart';

/// Shared tile loading for previews and the vendor's checkpoint picker.
class MapTile extends StatefulWidget {
  const MapTile(
      {super.key, required this.zoom, required this.x, required this.y});
  final int zoom;
  final int x;
  final int y;
  @override
  State<MapTile> createState() => _MapTileState();
}

class _MapTileState extends State<MapTile> {
  int _revision = 0;
  static const _headers = {'User-Agent': 'SonTraReLoop/0.1 (trekking mobile)'};
  String get _path => '${widget.zoom}/${widget.x}/${widget.y}.png';
  String get _primary =>
      '${const String.fromEnvironment('MAP_TILE_BASE_URL', defaultValue: 'https://tile.openstreetmap.de')}/$_path';
  String get _fallback => 'https://tile.openstreetmap.org/$_path';

  Future<void> _retry() async {
    await Future.wait([
      NetworkImage(_primary, headers: _headers).evict(),
      NetworkImage(_fallback, headers: _headers).evict(),
    ]);
    if (mounted) setState(() => _revision++);
  }

  @override
  Widget build(BuildContext context) => Image.network(
        _primary,
        key: ValueKey('$_primary:$_revision'),
        headers: _headers,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => Image.network(
          _fallback,
          headers: _headers,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => ColoredBox(
            color: const Color(0xFFE4EDE5),
            child: Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Text('Không tải được bản đồ',
                  textAlign: TextAlign.center, style: TextStyle(fontSize: 11)),
              TextButton.icon(
                  onPressed: _retry,
                  icon: const Icon(Icons.refresh, size: 16),
                  label: const Text('Thử lại')),
            ])),
          ),
        ),
      );
}
