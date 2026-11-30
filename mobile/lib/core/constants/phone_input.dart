import 'package:flutter/services.dart';

class PhoneInput {
  static final formatters = <TextInputFormatter>[
    FilteringTextInputFormatter.digitsOnly,
    LengthLimitingTextInputFormatter(10),
    TextInputFormatter.withFunction((oldValue, newValue) =>
        newValue.text.isEmpty || newValue.text.startsWith('0')
            ? newValue
            : oldValue),
  ];

  static String? validate(String? value, {bool required = true}) {
    final phone = (value ?? '').trim();
    if (phone.isEmpty) return required ? 'Vui lòng nhập số điện thoại' : null;
    return RegExp(r'^0[0-9]{9}$').hasMatch(phone)
        ? null
        : 'Số điện thoại phải gồm 10 số và bắt đầu bằng 0';
  }
}
