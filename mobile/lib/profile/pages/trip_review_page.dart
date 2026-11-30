import 'package:flutter/material.dart';
import '../data/profile_repository.dart';
import '../widgets/public_identity.dart';

class TripReviewPage extends StatefulWidget {
  const TripReviewPage(
      {super.key,
      required this.booking,
      this.repository = const ProfileRepository()});
  final Map<String, dynamic> booking;
  final ProfileRepository repository;

  @override
  State<TripReviewPage> createState() => _TripReviewPageState();
}

class _TripReviewPageState extends State<TripReviewPage> {
  final _form = GlobalKey<FormState>();
  late final _comment =
      TextEditingController(text: '${widget.booking['review_comment'] ?? ''}');
  late int _tourRating =
      int.tryParse('${widget.booking['review_rating']}') ?? 0;
  late int _guideRating =
      int.tryParse('${widget.booking['review_guide_rating']}') ?? 0;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_saving || !_form.currentState!.validate()) return;
    if (_tourRating == 0 ||
        (widget.booking['has_guide'] == true && _guideRating == 0)) {
      setState(
          () => _error = 'Vui lòng chọn số sao cho tour và hướng dẫn viên.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final message = await widget.repository.reviewTrip(widget.booking,
          tourRating: _tourRating,
          guideRating: _guideRating,
          comment: _comment.text,
          edit: widget.booking['has_reviewed'] == true);
      if (mounted) Navigator.pop(context, message);
    } catch (error) {
      if (mounted) {
        setState(() => _error = '$error'.replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _stars(String label, int rating, ValueChanged<int> changed) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.titleMedium),
          Wrap(
              children: List.generate(
                  5,
                  (index) => IconButton(
                        tooltip: '$label: ${index + 1} sao',
                        onPressed: _saving
                            ? null
                            : () => setState(() => changed(index + 1)),
                        icon: Icon(
                            index < rating ? Icons.star : Icons.star_border,
                            color: Colors.amber.shade800),
                      ))),
        ],
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Đánh giá chuyến đi & HDV')),
        body: Form(
            key: _form,
            child: ListView(padding: const EdgeInsets.all(20), children: [
              Text('${widget.booking['tour_title'] ?? 'Chuyến đi'}',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 20),
              _stars('Trải nghiệm tour', _tourRating,
                  (value) => _tourRating = value),
              if (widget.booking['has_guide'] == true) ...[
                const SizedBox(height: 16),
                ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: IdentityAvatar(
                        url: widget.booking['guide_avatar_url'] as String?),
                    title: Text(
                        '${widget.booking['guide_name'] ?? 'Hướng dẫn viên phụ trách'}'),
                    subtitle:
                        const Text('Hướng dẫn viên đã dẫn chuyến của bạn')),
                _stars('Hướng dẫn viên', _guideRating,
                    (value) => _guideRating = value),
              ],
              const SizedBox(height: 16),
              TextFormField(
                  controller: _comment,
                  enabled: !_saving,
                  minLines: 4,
                  maxLines: 8,
                  maxLength: 2000,
                  decoration: const InputDecoration(
                      labelText: 'Nhận xét',
                      hintText:
                          'Chia sẻ trải nghiệm với tour và hướng dẫn viên'),
                  validator: (value) => (value ?? '').trim().length < 10
                      ? 'Nhận xét cần ít nhất 10 ký tự.'
                      : null),
              if (_error != null)
                Text(_error!, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 16),
              FilledButton(
                  onPressed: _saving ? null : _submit,
                  child: Text(_saving ? 'Đang gửi…' : 'Gửi đánh giá')),
            ])),
      );
}
