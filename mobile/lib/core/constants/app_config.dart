class Appconfig {
  // Android Emulator maps 10.0.2.2 to the host machine.
  static const String ipAddress = '10.0.2.2';
  static const String port = '8000';
  static const String googleServerClientId =
      '549328711371-3h10tp4lqkb1gpbfb0c8so2ql2gph28i.apps.googleusercontent.com';

  static String get baseUrl => const String.fromEnvironment('API_BASE_URL',
      defaultValue: 'http://$ipAddress:$port');
  static String get apiBaseUrl => '$baseUrl/api/v1';
  static String get accountsBaseUrl => '$apiBaseUrl/accounts';
  static String get toursBaseUrl => '$apiBaseUrl/tours';
  static String get ordersBaseUrl => '$apiBaseUrl/orders';
  static String get paymentsBaseUrl => '$apiBaseUrl/payments';
  static String get challengingBaseUrl => '$apiBaseUrl/challenging';
  static String get gamificationBaseUrl => '$apiBaseUrl/gamification';
  static String get flashSalesBaseUrl => '$apiBaseUrl/flash-sales';
  static String get activeFlashSaleUrl => '$flashSalesBaseUrl/active-session/';
  static String get rewardsUrl => '$gamificationBaseUrl/rewards/';
  static String get statsUrl => '$gamificationBaseUrl/stats/';
  static String get vouchersUrl => '$gamificationBaseUrl/my-vouchers/';
  static String get bookingUrl => '$ordersBaseUrl/booking/';
  static String get myBookingsUrl => '$ordersBaseUrl/my-bookings/';
  static String refundRequestUrl(int id) =>
      '$toursBaseUrl/my-bookings/$id/refund-request/';
  static String get chatbotBaseUrl => '$apiBaseUrl/cms-chatbot/agent';
  static String get communityPostsUrl =>
      '$apiBaseUrl/cms-chatbot/community/posts/';
  static String get chatbotChatUrl => '$chatbotBaseUrl/chat/';
  static String get chatbotHistoryUrl => '$chatbotBaseUrl/history/';
  // payOS credentials are managed in backend/.env. The app calls our backend.
  static String get payosCreateUrl => '$paymentsBaseUrl/payos/create-link/';
  static String get vnpayCreateUrl => '$paymentsBaseUrl/vnpay/create-payment/';
  static String get vnpayReturnUrl => '$paymentsBaseUrl/vnpay/return/';
  static String vnpayStatusUrl(int id) => '$paymentsBaseUrl/vnpay/status/$id/';
  static String scheduleChatUrl(int id) => '$toursBaseUrl/field/$id/chat/';
  static String payosStatusUrl(int code) =>
      '$paymentsBaseUrl/payos/check-status/$code/';

  static String get loginUrl => '$accountsBaseUrl/login/';
  static String get forgotPasswordUrl => '$accountsBaseUrl/forgot-password/';
  static String get registerUrl => '$accountsBaseUrl/register/';
  static String get profileUrl => '$accountsBaseUrl/me/';
  static String get googleLoginUrl => '$accountsBaseUrl/google/';
  // The Android Facebook SDK reads its App ID and Client Token from
  // android/app/src/main/res/values/strings.xml.
  static String get facebookLoginUrl => '$accountsBaseUrl/facebook/';
}
