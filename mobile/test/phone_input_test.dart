import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/core/constants/phone_input.dart';

void main() {
  String format(String input, {String previous = ''}) {
    final old = TextEditingValue(text: previous);
    var value = TextEditingValue(text: input);
    for (final formatter in PhoneInput.formatters) {
      value = formatter.formatEditUpdate(old, value);
    }
    return value.text;
  }

  test('phone input allows digits only, caps at ten, and locks first digit',
      () {
    expect(format('090123456789'), '0901234567');
    expect(format('090 abc1234567'), '0901234567');
    expect(format('9'), '');
    expect(format('1901234567', previous: '0901234567'), '0901234567');
    expect(format('', previous: '0'), '');
  });
  test('phone must be exactly ten digits starting with zero', () {
    expect(PhoneInput.validate('0901234567'), isNull);
    for (final input in [
      '090123456',
      '09012345678',
      '1901234567',
      '+84901234567'
    ]) {
      expect(PhoneInput.validate(input), isNotNull);
    }
    expect(PhoneInput.validate('', required: false), isNull);
    expect(PhoneInput.validate(''), isNotNull);
  });
}
