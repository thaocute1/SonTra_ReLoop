import { resolveTrailImage } from '../utils/trailImages.js'

const DIFFICULTY_LABELS = {
  easy: 'Dễ',
  moderate: 'Trung bình',
  challenging: 'Thử thách',
  expert: 'Chuyên gia',
}

export const PUBLIC_TOURS_CATALOG = [
  {
    id: 'trekking-dinh-ban-co',
    slug: 'trekking-dinh-ban-co',
    title: 'Trekking Đỉnh Bàn Cờ & Chùa Linh Ứng',
    subtitle: 'Chinh phục nóc nhà bán đảo Sơn Trà ở độ cao 700m cùng góc nhìn toàn cảnh vịnh Đà Nẵng.',
    seoTitle: 'Tour Trekking Đỉnh Bàn Cờ & Chùa Linh Ứng — Giá, Lịch Trình | Sơn Trà REloop',
    seoDescription:
      'Đặt tour trekking Đỉnh Bàn Cờ (8.2 km, 4.5 giờ, mức Trung bình) xuất phát từ Bãi Bụt – Chùa Linh Ứng. Check-in GPS chuẩn BQL Sơn Trà, tích lũy Green Points và đóng góp 10% quỹ bảo tồn.',
    cover_image_url: '/images/trails/dinh-ban-co.jpg',
    price: 450000,
    price_formatted: '450.000 đ',
    difficulty_level: 'moderate',
    difficulty_label: 'Trung bình',
    duration_hours: 4.5,
    max_capacity: 15,
    tour_type: 'individual',
    tour_type_label: 'Cá nhân & Nhóm nhỏ',
    avg_rating: 4.9,
    total_reviews: 42,
    esg_fund_percent: 10,
    vendor_name: 'Sơn Trà Eco Trek',
    vendor_verified: true,
    updated_at: '2026-11-29T00:00:00+07:00',
    meetingPoint: 'Cổng Bãi Bụt – Khu vực chân Chùa Linh Ứng, bán đảo Sơn Trà, Đà Nẵng (có bãi đỗ xe máy & ô tô).',
    summary:
      'Tuyến trekking kinh điển kết nối cung đường rừng ven biển Bãi Bụt lên Đỉnh Bàn Cờ, đi qua trạm quan sát voọc chà vá chân nâu và điểm dừng chân ngắm toàn cảnh thành phố Đà Nẵng.',
    description:
      'Hành trình bắt đầu từ chân dốc Bãi Bụt lúc sáng sớm để đón không khí mát lành của rừng đặc dụng Sơn Trà. Đoàn di chuyển theo đường mòn bậc đá xen lẫn đường đất đỏ dưới tán rừng lá rộng, vượt độ cao +580m qua các điểm check-in GPS được Ban Quản lý bán đảo Sơn Trà kiểm duyệt. Tại Đỉnh Bàn Cờ (khoảng 700m so với mực nước biển), du khách nghỉ ngơi, thưởng thức nước điện giải thảo mộc và lắng nghe hướng dẫn viên bản địa chia sẻ về hệ sinh thái voọc chà vá chân nâu quý hiếm.',
    highlights: [
      'Đón bình minh và ngắm toàn cảnh bán đảo Sơn Trà, cầu Thuận Phước và vịnh Đà Nẵng từ Đỉnh Bàn Cờ.',
      'Điểm danh 4 trạm GPS/QR chuẩn hóa BQL để tự động nhận thưởng +120 Green Points.',
      'Quan sát sinh cảnh tự nhiên của loài voọc chà vá chân nâu (vào khung giờ 06:00–08:30).',
      'Trích tự động 10% giá vé (45.000 đ/khách) vào Quỹ bảo tồn & cứu hộ rừng Sơn Trà.',
    ],
    included: [
      'Hướng dẫn viên bản địa có chứng chỉ sơ cứu & am hiểu tuyến Đỉnh Bàn Cờ',
      'Bảo hiểm tai nạn du lịch sinh thái trong suốt hành trình',
      '1.5L nước uống điện giải, gậy trekking mượn theo đoàn và túi thu gom rác tái sử dụng',
      'Phí bảo tồn & điểm danh GPS trên hệ thống Sơn Trà REloop',
    ],
    packingList: [
      'Giày trekking hoặc giày thể thao có độ bám tốt (tránh dép lê, giày đế trơn)',
      'Áo khoác gió mỏng vì nhiệt độ trên Đỉnh Bàn Cờ thấp hơn chân núi 3–5°C',
      'Mũ rộng vành, kem chống nắng thân thiện rạn san hô và thuốc xịt côn trùng',
      'Điện thoại sạc đầy pin (tối thiểu 60%) để quét QR/GPS tại các trạm kiểm soát',
    ],
    safetyGuidelines: [
      'Không tự ý tách đoàn hoặc rẽ vào các lối mòn chưa được BQL Sơn Trà cấp phép.',
      'Giữ khoảng cách tối thiểu 30m, không gây tiếng ồn lớn và tuyệt đối không cho động vật hoang dã ăn.',
      'Trong trường hợp sương mù dày hoặc gió giật cấp 6 trên đỉnh, hướng dẫn viên có quyền rút ngắn thời gian dừng tại Đỉnh Bàn Cờ.',
      'Mang toàn bộ chai nhựa và rác cá nhân xuống chân núi; có thể kích hoạt SOS ngoại tuyến trên ứng dụng Sơn Trà REloop khi cần hỗ trợ.',
    ],
    faqs: [
      {
        question: 'Người mới chưa từng leo núi có đi được tuyến Đỉnh Bàn Cờ không?',
        answer:
          'Có. Tuyến có cự ly 8.2 km và độ dốc tăng dần (+580m), phù hợp với người có thể lực trung bình hoặc hay đi bộ thể dục 30 phút/ngày. Hướng dẫn viên sẽ điều chỉnh nhịp nghỉ mỗi 25–30 phút.',
      },
      {
        question: 'Khung giờ khởi hành đẹp nhất cho tuyến Đỉnh Bàn Cờ là khi nào?',
        answer:
          'Khung 05:30–06:00 sáng giúp tránh nắng gắt, dễ bắt gặp biển mây sớm và tăng cơ hội quan sát voọc chà vá chân nâu kiếm ăn buổi sáng.',
      },
      {
        question: 'Tour có bao gồm xe trung chuyển lên Chùa Linh Ứng không?',
        answer:
          'Điểm tập kết mặc định tại Bãi Bụt – Chùa Linh Ứng. Bạn có thể chọn thêm điểm đón tại trung tâm Đà Nẵng trong bước đặt chỗ sau khi đăng nhập.',
      },
      {
        question: 'Nếu trời mưa lớn thì lịch khởi hành Đỉnh Bàn Cờ được xử lý thế nào?',
        answer:
          'Nếu BQL Sơn Trà phát cảnh báo thời tiết nguy hiểm hoặc sạt lở, đoàn được dời lịch miễn phí sang ngày khác hoặc hoàn tiền 100% theo quy định.',
      },
    ],
    route: {
      start_point: 'Cổng Bãi Bụt – Chùa Linh Ứng',
      end_point: 'Đỉnh Bàn Cờ (700m)',
      total_distance_km: 8.2,
      elevation_gain_m: 580,
      coordinates: [
        [16.1003, 108.2772],
        [16.1072, 108.2738],
        [16.1145, 108.2689],
        [16.1194, 108.2651],
      ],
    },
    checkpoints: [
      {
        id: 'dbc-1',
        order_index: 1,
        name: 'Điểm tập kết Bãi Bụt – Chùa Linh Ứng',
        lat: 16.1003,
        lng: 108.2772,
        radius_tolerance_m: 40,
        desc: 'Kiểm tra trang bị, phổ biến quy tắc an toàn BQL và quét QR xuất phát.',
      },
      {
        id: 'dbc-2',
        order_index: 2,
        name: 'Vọng cảnh Vườn Thực Vật Sơn Trà',
        lat: 16.1072,
        lng: 108.2738,
        radius_tolerance_m: 35,
        desc: 'Trạm nghỉ dưới tán rừng nguyên sinh, nghe giới thiệu hệ thực vật đặc hữu.',
      },
      {
        id: 'dbc-3',
        order_index: 3,
        name: 'Dốc Đá Trắng – Điểm quan sát Voọc Chà Vá',
        lat: 16.1145,
        lng: 108.2689,
        radius_tolerance_m: 35,
        desc: 'Khu vực giữ im lặng tuyệt đối để quan sát linh trưởng tự nhiên từ xa.',
      },
      {
        id: 'dbc-4',
        order_index: 4,
        name: 'Đỉnh Bàn Cờ (700m)',
        lat: 16.1194,
        lng: 108.2651,
        radius_tolerance_m: 45,
        desc: 'Check-in chạm đích hoàn thành tuyến và nhận thưởng Green Points.',
      },
    ],
    sampleSchedules: [
      {
        id: 'sample-dbc-1',
        departure_date: 'Hàng tuần (Thứ 7 & Chủ Nhật)',
        formatted_date: 'Thứ 7 & CN hàng tuần',
        time_slot: '05:30 - 10:00',
        remaining_slots: 12,
        max_capacity: 15,
        price: 450000,
        price_formatted: '450.000 đ',
        status: 'open',
        status_label: 'Lịch tham khảo — đăng nhập để chọn ngày cụ thể',
        isSample: true,
      },
    ],
  },
  {
    id: 'kham-pha-cay-da-ngan-nam-bai-bac',
    slug: 'kham-pha-cay-da-ngan-nam-bai-bac',
    title: 'Khám phá Cây Đa Ngàn Năm & Bãi Bắc',
    subtitle: 'Tuyến trekking rừng mát dịu dành cho gia đình, người mới và du khách yêu sinh thái.',
    seoTitle: 'Tour Trekking Cây Đa Ngàn Năm & Bãi Bắc Sơn Trà | Sơn Trà REloop',
    seoDescription:
      'Trải nghiệm tuyến trekking Cây Đa Ngàn Năm & Bãi Bắc (6.5 km, 3.5 giờ, mức Dễ) khởi hành từ Trạm Kiểm lâm Yết Kiêu – Suối Ôm. Phù hợp gia đình và người mới bắt đầu.',
    cover_image_url: '/images/trails/bai-bac.jpg',
    price: 380000,
    price_formatted: '380.000 đ',
    difficulty_level: 'easy',
    difficulty_label: 'Dễ',
    duration_hours: 3.5,
    max_capacity: 16,
    tour_type: 'family',
    tour_type_label: 'Gia đình & Người mới',
    avg_rating: 4.8,
    total_reviews: 31,
    esg_fund_percent: 10,
    vendor_name: 'Rừng Xanh Sơn Trà',
    vendor_verified: true,
    updated_at: '2026-11-29T00:00:00+07:00',
    meetingPoint: 'Trạm Kiểm lâm Yết Kiêu – Ngã ba Suối Ôm, bán đảo Sơn Trà, Đà Nẵng.',
    summary:
      'Cung đường nhẹ nhàng len lỏi qua Suối Ôm rợp bóng cây cổ thụ, dẫn tới Cây Đa Di Sản hơn 800 năm tuổi và kết thúc tại bờ biển Bãi Bắc hoang sơ.',
    description:
      'Được thiết kế riêng cho người mới đi trekking và các gia đình có trẻ từ 8 tuổi trở lên, tuyến Cây Đa Ngàn Năm & Bãi Bắc có độ cao tích lũy khiêm tốn (+320m) nhưng giàu giá trị sinh thái. Đoàn đi bộ dọc con suối nhỏ mát rượi, tìm hiểu cây thuốc nam bản địa, dừng chân chiêm ngưỡng bộ rễ phụ khổng lồ của Cây Đa Di Sản Việt Nam và kết thúc hành trình bằng hoạt động nhặt rác tái chế nhẹ nhàng tại ghềnh đá Bãi Bắc.',
    highlights: [
      'Chiêm ngưỡng Cây Đa Ngàn Năm (Cây Di sản Việt Nam) với chu vi tán rộng hơn 100m.',
      'Lộ trình êm ái dọc Suối Ôm rợp bóng mát, phù hợp cho gia đình và người mới bắt đầu.',
      'Tham gia thử thách Green Loop thu gom rác nhựa ven Bãi Bắc để nhân đôi điểm thưởng.',
      'Đóng góp minh bạch 10% chi phí tour cho công tác tuần tra bảo vệ rừng đặc dụng.',
    ],
    included: [
      'Hướng dẫn viên sinh thái đồng hành suốt 3.5 giờ',
      'Nước uống bình cá nhân nạp lại, trái cây bản địa tại trạm Cây Đa',
      'Găng tay vải & túi lưới thu gom rác tuần hoàn (tùy chọn tham gia)',
      'Bảo hiểm du lịch và chứng nhận hoàn thành Hộ Chiếu Xanh',
    ],
    packingList: [
      'Giày thể thao đế mềm hoặc sandal trekking có quai hậu chắc chắn',
      'Quần áo thấm hút mồ hôi, mũ lưỡi trai và khăn lau',
      'Bình nước cá nhân 1L (khuyến khích không dùng chai nhựa dùng một lần)',
      'Áo dự phòng nếu muốn nghỉ chân hóng gió biển tại Bãi Bắc',
    ],
    safetyGuidelines: [
      'Không trèo lên các rễ phụ của Cây Đa Ngàn Năm để tránh làm tổn thương cây di sản.',
      'Đi đúng lối mòn ven Suối Ôm vì đá suối có thể trơn trượt vào sáng sớm hoặc sau mưa.',
      'Trẻ em dưới 14 tuổi cần có phụ huynh đi kèm suốt hành trình.',
      'Không bẻ cành, hái hoa rừng hoặc mang mẫu vật sinh học ra khỏi khu bảo tồn.',
    ],
    faqs: [
      {
        question: 'Trẻ em và người lớn tuổi có tham gia tuyến Cây Đa Ngàn Năm được không?',
        answer:
          'Rất phù hợp. Đường đi chủ yếu có độ dốc thoải (+320m) và nhiều bóng râm. Trẻ từ 8 tuổi và người lớn tuổi có sức khỏe ổn định đều có thể hoàn thành thoải mái.',
      },
      {
        question: 'Tuyến này có đi qua khu vực Bãi Bắc để tắm biển không?',
        answer:
          'Điểm cuối tuyến dừng tại khu vực ghềnh đá Bãi Bắc để nghỉ ngơi, chụp ảnh và thu gom rác ven bờ; tour tập trung vào trekking sinh thái nên không tổ chức bơi lội tự do ở khu vực sóng lớn.',
      },
      {
        question: 'Nên chọn đi buổi sáng hay buổi chiều cho tuyến Cây Đa – Bãi Bắc?',
        answer:
          'Buổi sáng (06:30–10:00) có không khí trong lành và ánh sáng xuyên tán rừng đẹp nhất. Buổi chiều (14:00–17:30) dịu nắng hơn ở đoạn gần biển.',
      },
      {
        question: 'Đặt tour xong có tích lũy Green Points để đổi quà không?',
        answer:
          'Có. Sau khi hoàn thành chuyến đi và quét đủ 4 checkpoint GPS, tài khoản của bạn nhận ngay +100 Green Points để đổi voucher hoặc đồ thủ công trên Marketplace.',
      },
    ],
    route: {
      start_point: 'Trạm Kiểm lâm Yết Kiêu – Suối Ôm',
      end_point: 'Cây Đa Ngàn Năm & Bãi Bắc',
      total_distance_km: 6.5,
      elevation_gain_m: 320,
      coordinates: [
        [16.1149, 108.2508],
        [16.1204, 108.2686],
        [16.1258, 108.2882],
        [16.1292, 108.2954],
      ],
    },
    checkpoints: [
      {
        id: 'cdb-1',
        order_index: 1,
        name: 'Trạm Kiểm lâm Yết Kiêu – Cửa Suối Ôm',
        lat: 16.1149,
        lng: 108.2508,
        radius_tolerance_m: 40,
        desc: 'Khởi động nhẹ, nhận bộ dụng cụ Eco-kit và quét QR điểm danh xuất phát.',
      },
      {
        id: 'cdb-2',
        order_index: 2,
        name: 'Lòng suối Đá Trắng – Rừng Tán Kín',
        lat: 16.1204,
        lng: 108.2686,
        radius_tolerance_m: 35,
        desc: 'Nghỉ chân bên dòng suối mát, tìm hiểu hệ thực vật tầng thấp của Sơn Trà.',
      },
      {
        id: 'cdb-3',
        order_index: 3,
        name: 'Cây Đa Ngàn Năm (Di sản Việt Nam)',
        lat: 16.1258,
        lng: 108.2882,
        radius_tolerance_m: 45,
        desc: 'Check-in bên gốc đa cổ thụ 800 năm tuổi và nghe câu chuyện bảo tồn.',
      },
      {
        id: 'cdb-4',
        order_index: 4,
        name: 'Bờ biển Bãi Bắc – Trạm Kết Thúc',
        lat: 16.1292,
        lng: 108.2954,
        radius_tolerance_m: 40,
        desc: 'Hoàn tất quét QR về đích và tổng kết điểm Green Loop.',
      },
    ],
    sampleSchedules: [
      {
        id: 'sample-cdb-1',
        departure_date: 'Hàng tuần (Thứ 6, Thứ 7, CN)',
        formatted_date: 'Thứ 6 – CN hàng tuần',
        time_slot: '06:30 - 10:00',
        remaining_slots: 14,
        max_capacity: 16,
        price: 380000,
        price_formatted: '380.000 đ',
        status: 'open',
        status_label: 'Lịch tham khảo — đăng nhập để chọn ngày cụ thể',
        isSample: true,
      },
    ],
  },
  {
    id: 'san-binh-minh-mui-nghe-ghenh-bang',
    slug: 'san-binh-minh-mui-nghe-ghenh-bang',
    title: 'Săn bình minh Mũi Nghê & Ghềnh Bàng',
    subtitle: 'Cung trekking ven vách đá Đông Nam đón tia nắng đầu tiên trên biển Đà Nẵng.',
    seoTitle: 'Tour Trekking Săn Bình Minh Mũi Nghê & Ghềnh Bàng | Sơn Trà REloop',
    seoDescription:
      'Chinh phục cung đường Mũi Nghê & Ghềnh Bàng (10.4 km, 5.5 giờ, mức Thử thách) xuất phát từ Cổng rừng Đông Nam – Bãi Đá Đen. Hướng dẫn viên chuyên trách và theo dõi GPS.',
    cover_image_url: '/images/trails/mui-nghe.jpg',
    price: 590000,
    price_formatted: '590.000 đ',
    difficulty_level: 'challenging',
    difficulty_label: 'Thử thách',
    duration_hours: 5.5,
    max_capacity: 10,
    tour_type: 'individual',
    tour_type_label: 'Chinh phục & Nhiếp ảnh',
    avg_rating: 4.9,
    total_reviews: 27,
    esg_fund_percent: 10,
    vendor_name: 'Đà Nẵng Trail Blazers',
    vendor_verified: true,
    updated_at: '2026-11-29T00:00:00+07:00',
    meetingPoint: 'Ngã ba Cổng rừng Đông Nam (hướng đi Bãi Đá Đen – Hồ Xanh), Sơn Trà, Đà Nẵng.',
    summary:
      'Hành trình xuất phát trước bình minh băng qua dốc đá ven rừng và sườn đồi cỏ lau để chạm tới Mũi Nghê — điểm đón ánh mặt trời đầu tiên của Đà Nẵng, kết hợp khám phá Ghềnh Bàng.',
    description:
      'Mũi Nghê & Ghềnh Bàng là tuyến thử thách hấp dẫn nhất phía Đông Nam bán đảo Sơn Trà. Đoàn xuất phát từ 04:45 sáng với đèn pin đội đầu chuyên dụng, vượt qua 10.4 km địa hình phối hợp giữa đường mòn rừng rậm, dốc đất đỏ và các ghềnh đá bazan sát biển. Hệ thống GPS theo dõi đoàn hoạt động liên tục đảm bảo không tách nhóm ở các đoạn đá trơn, giúp bạn an tâm tận hưởng khung cảnh bình minh rực rỡ và hồ nước xanh tự nhiên tại Mũi Nghê.',
    highlights: [
      'Đón những tia nắng bình minh đầu tiên tại cực Đông bán đảo Sơn Trà — Mũi Nghê.',
      'Trải nghiệm địa hình đa dạng: rừng rậm ven biển, đồi cỏ lau và ghềnh đá bazan kỳ vĩ.',
      'Giới hạn nhóm nhỏ tối đa 10 khách với 2 hướng dẫn viên dẫn đầu và khóa đuôi an toàn.',
      'Trích 10% giá tour (59.000 đ/khách) hỗ trợ đội tuần tra biển và bảo vệ rạn san hô Ghềnh Bàng.',
    ],
    included: [
      '2 hướng dẫn viên chuyên tuyến Mũi Nghê (dẫn đoàn + chốt đoàn có bộ đàm)',
      'Đèn pin đội đầu mượn cho chặng xuất phát 04:45 sáng & gậy trekking',
      'Bữa sáng năng lượng nhẹ tại Mũi Nghê (bánh mì ngũ cốc, trái cây, cà phê pha phin)',
      'Bảo hiểm tai nạn leo núi mức cao & bộ sơ cứu y tế chuyên dụng',
    ],
    packingList: [
      'Giày trekking cổ thấp hoặc cổ lửng có gai bám đá tốt (bắt buộc)',
      'Găng tay bám đá, quần dài co giãn chống trầy xước khi đi qua cỏ lau',
      'Tối thiểu 2L nước uống cá nhân + gói bù khoáng điện giải',
      'Túi chống nước cho điện thoại/máy ảnh khi di chuyển gần mép sóng tại Ghềnh Bàng',
    ],
    safetyGuidelines: [
      'Không tự ý xuống sát mép đá có sóng lớn hoặc nhảy xuống hồ nước tự nhiên khi thủy triều lên.',
      'Luôn đi giữa đội hình dẫn đầu và chốt đoàn; báo ngay cho hướng dẫn viên nếu có dấu hiệu chuột rút.',
      'Tuyệt đối không dùng đèn flash chiếu trực tiếp vào mắt động vật ban đêm trên chặng xuất phát.',
      'Đoàn có quyền chuyển hướng quay về sớm nếu gió biển vượt cấp 5 hoặc mưa lớn làm trơn ghềnh đá.',
    ],
    faqs: [
      {
        question: 'Tuyến Mũi Nghê & Ghềnh Bàng khó ở điểm nào?',
        answer:
          'Cự ly dài (10.4 km) và có những đoạn xuống dốc đá gồ ghề hướng ra biển đòi hỏi người tham gia có nền tảng thể lực tốt, giữ thăng bằng ổn định và mang giày bám đá tốt.',
      },
      {
        question: 'Tại sao tour xuất phát từ 04:45 sáng?',
        answer:
          'Xuất phát sớm giúp đoàn kịp tới điểm ngắm cảnh Mũi Nghê đúng lúc mặt trời mọc trên biển Đông (khoảng 05:30–05:45) và quay về trước khi nắng trưa gay gắt.',
      },
      {
        question: 'Khu vực Mũi Nghê sóng điện thoại yếu thì check-in GPS thế nào?',
        answer:
          'Ứng dụng Sơn Trà REloop hỗ trợ lưu tọa độ checkpoint ngoại tuyến và tự động đồng bộ ngay khi điện thoại có sóng trở lại hoặc khi hướng dẫn viên xác nhận tại điểm tập kết.',
      },
      {
        question: 'Tôi đi một mình có ghép đoàn Mũi Nghê được không?',
        answer:
          'Hoàn toàn được. Các lịch khởi hành cuối tuần mở ghép lẻ từ 1 khách, tối đa 10 khách/đoàn để đảm bảo an toàn và trải nghiệm yên tĩnh.',
      },
    ],
    route: {
      start_point: 'Cổng rừng Đông Nam – Bãi Đá Đen',
      end_point: 'Mũi Nghê & Ghềnh Bàng',
      total_distance_km: 10.4,
      elevation_gain_m: 440,
      coordinates: [
        [16.0982, 108.2825],
        [16.1038, 108.2942],
        [16.1089, 108.3065],
        [16.1045, 108.2988],
      ],
    },
    checkpoints: [
      {
        id: 'mn-1',
        order_index: 1,
        name: 'Cổng rừng Đông Nam – Điểm phát đèn đội đầu',
        lat: 16.0982,
        lng: 108.2825,
        radius_tolerance_m: 40,
        desc: 'Kiểm tra giày bám đá, phát bộ đàm/đèn đội đầu và xuất phát lúc 04:45.',
      },
      {
        id: 'mn-2',
        order_index: 2,
        name: 'Đồi Cỏ Lau Đông Sơn Trà',
        lat: 16.1038,
        lng: 108.2942,
        radius_tolerance_m: 35,
        desc: 'Đoạn chuyển tiếp từ rừng rậm sang sườn dốc hướng biển trước hừng đông.',
      },
      {
        id: 'mn-3',
        order_index: 3,
        name: 'Mũi Nghê – Điểm đón bình minh cực Đông',
        lat: 16.1089,
        lng: 108.3065,
        radius_tolerance_m: 45,
        desc: 'Ngắm mặt trời mọc, ăn sáng nhẹ và check-in checkpoint bình minh.',
      },
      {
        id: 'mn-4',
        order_index: 4,
        name: 'Ghềnh Bàng – Bãi Đá Bazan',
        lat: 16.1045,
        lng: 108.2988,
        radius_tolerance_m: 40,
        desc: 'Nghỉ chân ngắm vịnh biển xanh ngọc trước khi theo đường mòn về điểm kết thúc.',
      },
    ],
    sampleSchedules: [
      {
        id: 'sample-mn-1',
        departure_date: 'Hàng tuần (Thứ 7 & Chủ Nhật)',
        formatted_date: 'Thứ 7 & CN hàng tuần',
        time_slot: '04:45 - 10:15',
        remaining_slots: 8,
        max_capacity: 10,
        price: 590000,
        price_formatted: '590.000 đ',
        status: 'open',
        status_label: 'Lịch tham khảo — đăng nhập để chọn ngày cụ thể',
        isSample: true,
      },
    ],
  },
]

export function findCatalogTourBySlug(slug) {
  if (!slug) return null
  const normalized = String(slug).trim().toLowerCase()
  return PUBLIC_TOURS_CATALOG.find((item) => item.slug.toLowerCase() === normalized) || null
}

function buildDynamicRouteExtras(tour) {
  const title = tour?.title || 'Tuyến trekking Sơn Trà'
  const startPoint = tour?.route?.start_point || 'Cổng rừng bán đảo Sơn Trà'
  const endPoint = tour?.route?.end_point || 'Đỉnh quan sát sinh thái Sơn Trà'
  const distanceKm = Number(tour?.route?.total_distance_km || 7.5)
  const elevationM = Number(tour?.route?.elevation_gain_m || 380)
  const durationHours = Number(tour?.duration_hours || 4)
  const diffLabel = DIFFICULTY_LABELS[tour?.difficulty_level] || tour?.difficulty_label || 'Trung bình'
  const priceFormatted = tour?.price_formatted || `${Number(tour?.price || 450000).toLocaleString('vi-VN')} đ`

  return {
    meetingPoint: `${startPoint}, bán đảo Sơn Trà, Đà Nẵng.`,
    summary:
      tour?.description ||
      `${title} dài ${distanceKm} km (độ cao tích lũy +${elevationM}m), xuất phát từ ${startPoint} tới ${endPoint}.`,
    highlights: [
      `Lộ trình ${distanceKm} km từ ${startPoint} đến ${endPoint} với độ khó ${diffLabel}.`,
      `Tích lũy Green Points tự động qua hệ thống checkpoint GPS/QR chuẩn BQL Sơn Trà.`,
      `Minh bạch 10% doanh thu vé đóng góp cho quỹ bảo tồn hệ sinh thái bán đảo Sơn Trà.`,
    ],
    included: [
      'Hướng dẫn viên bản địa am hiểu tuyến đường và quy định bảo tồn Sơn Trà',
      'Bảo hiểm du lịch sinh thái trong suốt thời lượng tuyến',
      'Nước uống bổ sung điện giải và túi thu gom rác cá nhân',
    ],
    packingList: [
      'Giày trekking hoặc giày thể thao có độ bám tốt',
      'Bình nước cá nhân tối thiểu 1.5L và trang phục gọn nhẹ thấm hút mồ hôi',
      'Điện thoại đủ pin để quét mã QR/GPS tại các trạm kiểm soát',
    ],
    safetyGuidelines: [
      'Đi theo đoàn và tuân thủ hướng dẫn của hướng dẫn viên, không tách rời lối mòn đã duyệt.',
      'Giữ khoảng cách an toàn với động vật hoang dã, không xả rác trong rừng đặc dụng.',
      'Thông báo ngay qua nút SOS hoặc bộ đàm của hướng dẫn viên nếu cảm thấy mệt hoặc mất dấu.',
    ],
    faqs: [
      {
        question: `Tuyến "${title}" kéo dài bao lâu và phù hợp với ai?`,
        answer: `Hành trình dự kiến ${durationHours} giờ với cự ly ${distanceKm} km, độ khó ${diffLabel}, phù hợp với du khách có sức khỏe ổn định và chuẩn bị giày đi rừng phù hợp.`,
      },
      {
        question: `Điểm xuất phát và giá vé của "${title}" là bao nhiêu?`,
        answer: `Đoàn tập trung tại ${startPoint}. Giá vé niêm yết ${priceFormatted}/khách, đã bao gồm 10% đóng góp Quỹ bảo tồn Sơn Trà.`,
      },
      {
        question: 'Làm thế nào để đặt chỗ và nhận Green Points?',
        answer: 'Bạn chọn lịch khởi hành còn trống, đăng nhập tài khoản Sơn Trà REloop để hoàn tất đặt vé và quét QR tại các checkpoint trong chuyến đi.',
      },
    ],
  }
}

export function enrichTourWithSeoContent(rawTour, index = 0) {
  if (!rawTour) return null
  const preset = findCatalogTourBySlug(rawTour.slug) || {}
  const dynamic = buildDynamicRouteExtras(rawTour)
  const resolvedImage = resolveTrailImage(
    {
      ...preset,
      ...rawTour,
      cover_image_url: rawTour.cover_image_url || preset.cover_image_url,
    },
    index
  )

  const difficultyLevel = rawTour.difficulty_level || preset.difficulty_level || 'moderate'
  const difficultyLabel =
    rawTour.difficulty_label || preset.difficulty_label || DIFFICULTY_LABELS[difficultyLevel] || 'Trung bình'
  const price = Number(rawTour.price ?? preset.price ?? 450000)
  const priceFormatted = rawTour.price_formatted || `${price.toLocaleString('vi-VN')} đ`

  const liveSchedules = Array.isArray(rawTour.schedules) ? rawTour.schedules : []
  const schedules = liveSchedules.length > 0 ? liveSchedules : preset.sampleSchedules || []

  const title = rawTour.title || preset.title || 'Tuyến trekking Sơn Trà'
  const description =
    (rawTour.description && rawTour.description.trim().length > 40 ? rawTour.description : '') ||
    preset.description ||
    dynamic.summary

  const route = {
    ...(preset.route || {}),
    ...(rawTour.route || {}),
  }

  return {
    ...preset,
    ...rawTour,
    title,
    slug: rawTour.slug || preset.slug,
    subtitle: rawTour.subtitle || preset.subtitle || dynamic.summary,
    description,
    summary: rawTour.summary || preset.summary || dynamic.summary,
    cover_image_url: resolvedImage.src,
    fallback_image_url: resolvedImage.fallback,
    price,
    price_formatted: priceFormatted,
    difficulty_level: difficultyLevel,
    difficulty_label: difficultyLabel,
    duration_hours: Number(rawTour.duration_hours ?? preset.duration_hours ?? 4),
    avg_rating: Number(rawTour.avg_rating ?? preset.avg_rating ?? 0),
    total_reviews: Number(rawTour.total_reviews ?? preset.total_reviews ?? 0),
    esg_fund_percent: Number(rawTour.esg_fund_percent ?? preset.esg_fund_percent ?? 10),
    meetingPoint: rawTour.meetingPoint || preset.meetingPoint || dynamic.meetingPoint,
    highlights: rawTour.highlights || preset.highlights || dynamic.highlights,
    included: rawTour.included || preset.included || dynamic.included,
    packingList: rawTour.packingList || preset.packingList || dynamic.packingList,
    safetyGuidelines: rawTour.safetyGuidelines || preset.safetyGuidelines || dynamic.safetyGuidelines,
    faqs: rawTour.faqs || preset.faqs || dynamic.faqs,
    route,
    checkpoints:
      Array.isArray(rawTour.checkpoints) && rawTour.checkpoints.length > 0
        ? rawTour.checkpoints
        : preset.checkpoints || [],
    schedules,
    seoTitle:
      rawTour.seoTitle ||
      preset.seoTitle ||
      `${title} — Giá ${priceFormatted}, Lịch Trình | Sơn Trà REloop`,
    seoDescription:
      rawTour.seoDescription ||
      preset.seoDescription ||
      `${title} (${route.total_distance_km || 7.5} km, ${Number(rawTour.duration_hours ?? preset.duration_hours ?? 4)} giờ, mức ${difficultyLabel}) tại bán đảo Sơn Trà. Xem lịch khởi hành, hướng dẫn an toàn và đặt vé cùng Sơn Trà REloop.`,
  }
}

export function mergePublicTours(apiTours) {
  if (!Array.isArray(apiTours) || apiTours.length === 0) {
    return PUBLIC_TOURS_CATALOG.map((tour, idx) => enrichTourWithSeoContent(tour, idx))
  }
  return apiTours.map((tour, idx) => enrichTourWithSeoContent(tour, idx))
}
