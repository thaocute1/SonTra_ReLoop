import 'package:flutter/material.dart';
import '../../guide/domain/trip.dart';
import '../../guide/pages/trip_map.dart';
import '../domain/vendor_repository.dart';
import 'checkpoint_map_picker.dart';

Widget vendorRoutePreview(VendorRecord tour) {
  final checkpoints = vendorRecords(tour['checkpoints']);
  return TripMap(
      detail: TripDetail({
    'route': {
      'checkpoints': [
        for (final cp in checkpoints)
          {
            ...cp,
            'latitude': cp['lat'] ?? cp['latitude'],
            'longitude': cp['lng'] ?? cp['longitude']
          },
      ]
    }
  }));
}

class VendorRouteEditor extends StatefulWidget {
  const VendorRouteEditor({super.key});
  @override
  State<VendorRouteEditor> createState() => _VendorRouteEditorState();
}

class _VendorRouteEditorState extends State<VendorRouteEditor> {
  final _points = <VendorRecord>[];
  Future<void> _suggestRoute() async {
    final apply = await showModalBottomSheet<bool>(
        context: context,
        isScrollControlled: true,
        builder: (context) => SafeArea(
                child: SingleChildScrollView(
                    child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Tuyến gợi ý Sơn Trà – Đỉnh Bàn Cờ',
                        style: TextStyle(
                            fontSize: 18, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 12),
                    vendorRoutePreview({'checkpoints': _suggestedPoints}),
                    const SizedBox(height: 12),
                    for (final (i, point) in _suggestedPoints.indexed)
                      Text('${i + 1}. ${point['name']}'),
                    const SizedBox(height: 12),
                    const Text(
                        'Tuyến mẫu gồm các checkpoint, đường nối không phải chỉ dẫn đường mòn. Bạn có thể chỉnh từng trạm trên bản đồ.'),
                    if (_points.isNotEmpty)
                      const Padding(
                          padding: EdgeInsets.only(top: 8),
                          child: Text(
                              'Áp dụng sẽ thay thế các trạm đang thiết lập.')),
                    const SizedBox(height: 16),
                    SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                            onPressed: () => Navigator.pop(context, true),
                            icon: const Icon(Icons.auto_fix_high),
                            label: const Text('Áp dụng tuyến gợi ý'))),
                  ]),
            ))));
    if (apply == true && mounted) {
      setState(() {
        _points
          ..clear()
          ..addAll(_suggestedPoints
              .map((point) => Map<String, dynamic>.from(point)));
      });
    }
  }

  static const _suggestedPoints = <VendorRecord>[
    {
      'name': 'Chân dốc Hoàng Sa (Thọ Quang)',
      'lat': 16.1018,
      'lng': 108.2530,
      'radius_tolerance_m': 30,
      'desc': 'Điểm danh tập kết xuất phát'
    },
    {
      'name': 'Trạm kiểm lâm Suối Lớn',
      'lat': 16.1105,
      'lng': 108.2610,
      'radius_tolerance_m': 30,
      'desc': 'Trạm dừng chân kiểm tra nước'
    },
    {
      'name': 'Vọng cảnh vịnh Đà Nẵng',
      'lat': 16.1180,
      'lng': 108.2720,
      'radius_tolerance_m': 30,
      'desc': 'Điểm ngắm voọc chà vá'
    },
    {
      'name': 'Đỉnh Bàn Cờ (độ cao 700m)',
      'lat': 16.1215,
      'lng': 108.2810,
      'radius_tolerance_m': 50,
      'desc': 'Đích đến check-in hoàng hôn'
    },
  ];
  Future<void> _point({int? index}) async {
    final point = await Navigator.push<VendorRecord>(
        context,
        MaterialPageRoute(
          builder: (_) => CheckpointMapPicker(
              initial: index == null ? null : _points[index], points: _points),
        ));
    if (point != null && mounted) {
      setState(() {
        point['radius_tolerance_m'] =
            int.parse('${point['radius_tolerance_m']}');
        if (index == null) {
          _points.add(point);
        } else {
          _points[index] = point;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: const Text('Bước 2/3 • Tuyến GPS')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        const Text(
            'Thiết lập các trạm theo thứ tự đi qua. Trạm đầu là điểm xuất phát và trạm cuối là điểm kết thúc.'),
        const SizedBox(height: 12),
        OutlinedButton.icon(
            onPressed: _suggestRoute,
            icon: const Icon(Icons.auto_fix_high),
            label: const Text('Tự động chọn tuyến gợi ý')),
        if (_points.isNotEmpty) vendorRoutePreview({'checkpoints': _points}),
        for (final (index, point) in _points.indexed)
          ListTile(
              title: Text(
                  'CP-${(index + 1).toString().padLeft(2, '0')} • ${point['name']}'),
              subtitle: Text(
                  '${point['lat']}, ${point['lng']} • ${point['radius_tolerance_m']}m'),
              onTap: () => _point(index: index),
              trailing: IconButton(
                  icon: const Icon(Icons.delete_outline),
                  tooltip: 'Xóa trạm',
                  onPressed: () => setState(() => _points.removeAt(index)))),
        OutlinedButton.icon(
            onPressed: () => _point(),
            icon: const Icon(Icons.add_location_alt_outlined),
            label: const Text('Thêm checkpoint')),
        FilledButton(
            onPressed: _points.length < 2
                ? null
                : () => Navigator.pop(context, <VendorRecord>[
                      for (final (index, point) in _points.indexed)
                        {...point, 'order_index': index + 1}
                    ]),
            child: const Text('Tiếp tục • Chuyến khởi hành')),
      ]));
}
