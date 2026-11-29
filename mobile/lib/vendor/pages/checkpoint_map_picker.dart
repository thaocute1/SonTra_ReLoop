import 'dart:math' as math;
import 'dart:async';
import 'package:flutter/material.dart';
import '../../guide/pages/trip_map.dart';
import '../../guide/pages/map_tile.dart';
import '../domain/vendor_repository.dart';
import '../data/map_place_repository.dart';

class CheckpointMapPicker extends StatefulWidget {
  const CheckpointMapPicker(
      {super.key,
      this.initial,
      this.points = const [],
      this.places = const MapPlaceRepository()});
  final MapPlaceRepository places;
  final VendorRecord? initial;
  final List<VendorRecord> points;

  @override
  State<CheckpointMapPicker> createState() => _CheckpointMapPickerState();
}

class _CheckpointMapPickerState extends State<CheckpointMapPicker> {
  final _form = GlobalKey<FormState>();
  late final _name =
      TextEditingController(text: '${widget.initial?['name'] ?? ''}');
  late Offset _center = widget.initial == null
      ? mercator(16.1105, 108.2610)
      : mercator((widget.initial!['lat'] as num).toDouble(),
          (widget.initial!['lng'] as num).toDouble());
  late Offset? _selected = widget.initial == null ? null : _center;
  late int _radius =
      int.tryParse('${widget.initial?['radius_tolerance_m']}') ?? 30;
  int _zoom = 14;
  Timer? _nameTimer;
  int _lookup = 0;
  bool _findingName = false;
  String? _nameHint;
  String? _automaticName;
  final _northWest = mercator(16.17, 108.20);
  final _southEast = mercator(16.065, 108.365);
  Offset _gestureCenter = Offset.zero;
  Offset _gestureFocal = Offset.zero;
  double get _scale => 256.0 * math.pow(2, _zoom);

  @override
  void dispose() {
    _nameTimer?.cancel();
    _name.dispose();
    super.dispose();
  }

  Offset _boundedCenter(Offset point, Offset half) {
    double limit(double value, double min, double max, double margin) =>
        min + margin >= max - margin
            ? (min + max) / 2
            : value.clamp(min + margin, max - margin);
    return Offset(
        limit(point.dx, _northWest.dx, _southEast.dx, half.dx / _scale),
        limit(point.dy, _northWest.dy, _southEast.dy, half.dy / _scale));
  }

  void _findName(Offset point) {
    _nameTimer?.cancel();
    final revision = ++_lookup;
    if (_automaticName != null && _name.text == _automaticName) {
      _name.clear();
    }
    _automaticName = null;
    final before = _name.text;
    setState(() {
      _findingName = true;
      _nameHint = null;
    });
    _nameTimer = Timer(const Duration(milliseconds: 450), () async {
      final coordinate = _coordinate(point);
      try {
        final name =
            await widget.places.getPlaceName(coordinate.dx, coordinate.dy);
        if (!mounted || revision != _lookup) return;
        setState(() {
          _findingName = false;
          if (_name.text == before && name != null) {
            _name.text = name;
            _automaticName = name;
          }
          _nameHint = name == null
              ? 'Điểm này chưa có tên. Bạn có thể nhập tên trạm.'
              : 'Tên địa điểm từ OpenStreetMap';
        });
      } catch (_) {
        if (mounted && revision == _lookup) {
          setState(() {
            _findingName = false;
            _nameHint =
                'Không tải được tên địa điểm. Bạn có thể nhập tên trạm.';
          });
        }
      }
    });
  }

  Offset _coordinate(Offset point) {
    final n = math.pi * (1 - 2 * point.dy);
    final lat = math.atan((math.exp(n) - math.exp(-n)) / 2) * 180 / math.pi;
    return Offset(lat, point.dx * 360 - 180);
  }

  void _save() {
    if (!_form.currentState!.validate()) return;
    if (_selected == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Hãy chạm bản đồ để chọn vị trí trạm.')));
      return;
    }
    final coordinate = _coordinate(_selected!);
    Navigator.pop(context, <String, dynamic>{
      ...?widget.initial,
      'name': _name.text.trim(),
      'lat': coordinate.dx,
      'lng': coordinate.dy,
      'radius_tolerance_m': _radius,
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
            title: Text(
                widget.initial == null
                    ? 'Chọn checkpoint trên bản đồ'
                    : 'Sửa checkpoint trên bản đồ',
                style: const TextStyle(fontSize: 17))),
        body: Column(children: [
          const Padding(
              padding: EdgeInsets.all(12),
              child: Text(
                  'Bản đồ khu vực Sơn Trà. Chạm để chọn trạm và lấy tên địa điểm.')),
          Expanded(child: LayoutBuilder(builder: (context, constraints) {
            final half =
                Offset(constraints.maxWidth / 2, constraints.maxHeight / 2);
            final camera = _boundedCenter(_center, half);
            final origin = camera * _scale - half;
            Offset local(Offset p) => p * _scale - origin;
            return Stack(clipBehavior: Clip.hardEdge, children: [
              Positioned.fill(
                  child: GestureDetector(
                key: const ValueKey('checkpoint-map'),
                behavior: HitTestBehavior.opaque,
                onScaleStart: (details) {
                  _gestureCenter = camera;
                  _gestureFocal = details.localFocalPoint;
                },
                onScaleUpdate: (details) => setState(() {
                  final next = _gestureCenter -
                      (details.localFocalPoint - _gestureFocal) / _scale;
                  _center = _boundedCenter(next, half);
                }),
                onTapUp: (details) {
                  FocusScope.of(context).unfocus();
                  final point = (details.localPosition + origin) / _scale;
                  setState(() => _selected = point);
                  _findName(point);
                },
                child: Stack(children: [
                  const Positioned.fill(
                      child: ColoredBox(color: Color(0xFFE4EDE5))),
                  for (var x = (origin.dx / 256).floor();
                      x <= ((origin.dx + constraints.maxWidth) / 256).floor();
                      x++)
                    for (var y = (origin.dy / 256).floor();
                        y <=
                            ((origin.dy + constraints.maxHeight) / 256).floor();
                        y++)
                      if (x >= 0 &&
                          y >= 0 &&
                          x < (1 << _zoom) &&
                          y < (1 << _zoom))
                        Positioned(
                            left: x * 256 - origin.dx,
                            top: y * 256 - origin.dy,
                            width: 256,
                            height: 256,
                            child: MapTile(zoom: _zoom, x: x, y: y)),
                  for (final (i, point) in widget.points.indexed)
                    Positioned(
                        left: local(mercator((point['lat'] as num).toDouble(),
                                    (point['lng'] as num).toDouble()))
                                .dx -
                            12,
                        top: local(mercator((point['lat'] as num).toDouble(),
                                    (point['lng'] as num).toDouble()))
                                .dy -
                            12,
                        child: IgnorePointer(
                            child: CircleAvatar(
                                radius: 12,
                                child: Text('${i + 1}',
                                    style: const TextStyle(fontSize: 11))))),
                  if (_selected != null)
                    Positioned(
                        left: local(_selected!).dx - 20,
                        top: local(_selected!).dy - 40,
                        child: const IgnorePointer(
                            child: Icon(Icons.location_pin,
                                size: 40, color: Color(0xFFE65332)))),
                ]),
              )),
              Positioned(
                  right: 12,
                  top: 12,
                  child: Column(children: [
                    FloatingActionButton.small(
                        heroTag: 'map-zoom-in',
                        tooltip: 'Phóng to',
                        onPressed:
                            _zoom >= 18 ? null : () => setState(() => _zoom++),
                        child: const Icon(Icons.add)),
                    const SizedBox(height: 8),
                    FloatingActionButton.small(
                        heroTag: 'map-zoom-out',
                        tooltip: 'Thu nhỏ',
                        onPressed:
                            _zoom <= 14 ? null : () => setState(() => _zoom--),
                        child: const Icon(Icons.remove)),
                  ])),
              const Positioned(
                  left: 4,
                  bottom: 4,
                  child: ColoredBox(
                      color: Colors.white,
                      child: Text(
                          '© OpenStreetMap contributors / OSM Deutschland',
                          style: TextStyle(fontSize: 10)))),
            ]);
          })),
          SafeArea(
              top: false,
              child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Form(
                      key: _form,
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        TextFormField(
                            controller: _name,
                            decoration: InputDecoration(
                                labelText: 'Tên trạm',
                                helperText: _findingName
                                    ? 'Đang tìm tên địa điểm…'
                                    : _nameHint,
                                helperMaxLines: 2,
                                suffixIcon: _findingName
                                    ? const Padding(
                                        padding: EdgeInsets.all(14),
                                        child: SizedBox(
                                            width: 18,
                                            height: 18,
                                            child: CircularProgressIndicator(
                                                strokeWidth: 2)))
                                    : null,
                                border: const OutlineInputBorder()),
                            validator: (v) => v == null || v.trim().isEmpty
                                ? 'Vui lòng nhập tên trạm.'
                                : null),
                        const SizedBox(height: 8),
                        Row(children: [
                          Expanded(
                              child: DropdownButtonFormField<int>(
                                  initialValue: _radius,
                                  decoration: const InputDecoration(
                                      labelText: 'Bán kính quét GPS'),
                                  items: [
                                    for (final radius in [20, 30, 50, 100])
                                      DropdownMenuItem(
                                          value: radius,
                                          child: Text('${radius}m'))
                                  ],
                                  onChanged: (value) =>
                                      setState(() => _radius = value!))),
                          const SizedBox(width: 16),
                          FilledButton.icon(
                              onPressed: _save,
                              icon: const Icon(Icons.check),
                              label: const Text('Lưu trạm')),
                        ]),
                        if (_selected == null)
                          const Text('Chưa chọn vị trí trên bản đồ',
                              style: TextStyle(
                                  fontSize: 12, color: Color(0xFF718078))),
                      ])))),
        ]),
      );
}
