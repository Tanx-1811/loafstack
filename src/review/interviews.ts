export interface Interview {
  id: string;
  title: string;
  ask: string;
  /** What a good answer covers, in the order one would talk about it. */
  steps: { title: string; minutes: number; points: string[] }[];
  /** Lessons worth going back to. */
  lessons: string[];
  /** Brief in the workshop that is closest to this. */
  brief?: string;
}

const clarify = (points: string[]) => ({ title: 'Hỏi cho rõ đề', minutes: 5, points });
const estimate = (points: string[]) => ({ title: 'Ước lượng', minutes: 5, points });
const draw = (points: string[]) => ({ title: 'Vẽ bức tranh lớn', minutes: 10, points });
const deep = (points: string[]) => ({ title: 'Đào sâu một chỗ khó', minutes: 15, points });
const trade = (points: string[]) => ({ title: 'Đánh đổi và chỗ có thể hỏng', minutes: 5, points });

export const INTERVIEWS: Interview[] = [
  {
    id: 'rut-gon',
    title: 'Dịch vụ rút gọn liên kết',
    ask: 'Thiết kế một dịch vụ biến địa chỉ dài thành địa chỉ ngắn, bấm vào thì chuyển tới địa chỉ gốc.',
    steps: [
      clarify([
        'Liên kết có hết hạn không, có tự chọn tên không',
        'Có cần đếm lượt bấm không',
        'Đọc nhiều hơn ghi bao nhiêu lần',
      ]),
      estimate([
        'Số liên kết mới mỗi ngày, số lượt bấm mỗi giây lúc cao điểm',
        'Dung lượng sau 5 năm',
        'Mã ngắn cần mấy ký tự để không cạn',
      ]),
      draw([
        'API tạo và API chuyển hướng tách nhau',
        'Cơ sở dữ liệu dạng khoá và giá trị',
        'Cache cho những liên kết đang nóng',
      ]),
      deep([
        'Sinh mã không trùng: đếm tăng dần, băm, hay cấp sẵn từng dải',
        'Chuyển hướng 301 hay 302 và ảnh hưởng tới việc đếm',
        'Đếm lượt bấm qua hàng đợi để không làm chậm chuyển hướng',
      ]),
      trade([
        'Một liên kết đột nhiên cực nóng',
        'Chặn liên kết lừa đảo và người tạo hàng loạt',
        'Mã đoán được thì lộ liên kết của người khác',
      ]),
    ],
    lessons: ['tu-giu-nong', 'day-phieu', 'moi-nguoi-may-o'],
    brief: 'bao-tuong',
  },
  {
    id: 'ban-ve',
    title: 'Bán vé hoà nhạc',
    ask: 'Mười vạn người cùng bấm mua 5.000 vé lúc 9 giờ sáng. Thiết kế hệ thống không bán trùng ghế.',
    steps: [
      clarify(['Có chọn ghế cụ thể không', 'Giữ ghế bao lâu để chờ thanh toán', 'Mỗi người mua tối đa mấy vé']),
      estimate([
        'Lượng truy cập trong phút đầu so với ngày thường',
        'Bao nhiêu phần trăm chỉ xem, bao nhiêu thật sự ghi',
      ]),
      draw([
        'Phòng chờ ảo trước cửa, cho vào từng đợt',
        'Trang sự kiện phục vụ từ CDN',
        'Dịch vụ giữ ghế, dịch vụ thanh toán, hàng đợi gửi vé',
      ]),
      deep([
        'Giữ ghế bằng ghi có điều kiện hoặc khoá, có hạn tự nhả',
        'Khoá chống trùng cho thanh toán khi khách bấm hai lần',
        'Cổng thanh toán báo về trễ hoặc báo hai lần',
      ]),
      trade(['Thà báo hết vé nhầm còn hơn bán trùng', 'Cổng thanh toán chậm thì ghế đang giữ xử lý sao', 'Bot gom vé']),
    ],
    lessons: ['day-phieu', 'nha-cung-cap', 'goi-niem-phong', 'moi-nguoi-may-o'],
    brief: 'mo-ban-ve',
  },
  {
    id: 'chat',
    title: 'Ứng dụng nhắn tin',
    ask: 'Thiết kế nhắn tin một với một và nhóm tới 200 người, có trạng thái đã nhận, đã xem.',
    steps: [
      clarify([
        'Có cần xem lại toàn bộ lịch sử trên máy mới không',
        'Nhóm lớn nhất bao nhiêu người',
        'Có gửi ảnh, tệp không',
      ]),
      estimate(['Số người online cùng lúc, tức số kết nối đang mở', 'Số tin mỗi giây, nhân lên khi gửi vào nhóm']),
      draw([
        'Máy chủ giữ kết nối tách khỏi máy chủ xử lý',
        'Kênh chung để chuyển tin giữa các máy giữ kết nối',
        'Kho tin nhắn chia theo cuộc trò chuyện',
      ]),
      deep([
        'Thứ tự tin trong một cuộc trò chuyện',
        'Người nhận đang offline: lưu lại, gửi thông báo đẩy, đồng bộ bù khi mở máy',
        'Chống gửi trùng bằng mã do máy khách sinh',
      ]),
      trade([
        'Một máy giữ kết nối sập, cả vạn người nối lại cùng lúc',
        'Trạng thái "đang online" tốn hơn người ta tưởng',
        'Mã hoá đầu cuối thì tìm kiếm ở máy chủ không làm được',
      ]),
    ],
    lessons: ['banh-chin-thi-goi', 'chia-kho', 'day-phieu'],
  },
  {
    id: 'bang-tin',
    title: 'Bảng tin mạng xã hội',
    ask: 'Mỗi người theo dõi vài trăm người khác. Mở ứng dụng là thấy bài mới nhất của họ, trong nửa giây.',
    steps: [
      clarify([
        'Xếp theo thời gian hay theo mức quan tâm',
        'Trễ bao lâu thì chấp nhận được',
        'Có người nổi tiếng với hàng triệu người theo dõi không',
      ]),
      estimate([
        'Tỉ lệ đọc so với đăng',
        'Một bài của người thường và của người nổi tiếng phải tới bao nhiêu bảng tin',
      ]),
      draw([
        'Kho bài viết, kho quan hệ theo dõi, bảng tin làm sẵn trong cache',
        'Hàng đợi phát bài tới bảng tin người theo dõi',
        'Ảnh và video ở kho tệp, phục vụ qua CDN',
      ]),
      deep([
        'Làm sẵn lúc đăng hay gom lúc đọc, và cách trộn hai kiểu cho người nổi tiếng',
        'Phân trang bằng con trỏ thay vì số trang',
        'Xoá bài hoặc chặn người thì bảng tin làm sẵn sửa ra sao',
      ]),
      trade([
        'Thấy bài trễ vài giây không sao, mất bài thì có',
        'Người ít mở ứng dụng thì có nên làm sẵn không',
        'Tủ cache nguội khi khởi động lại',
      ]),
    ],
    lessons: ['tu-giu-nong', 'kho-phu', 'muc-luc-so', 'kiot-dau-ngo'],
    brief: 'bao-tuong',
  },
  {
    id: 'thanh-toan',
    title: 'Nhận thanh toán cho cửa hàng',
    ask: 'Cửa hàng trực tuyến cần thu tiền qua hai cổng thanh toán bên ngoài. Không được thu hai lần, không được mất đơn.',
    steps: [
      clarify([
        'Có hoàn tiền một phần không',
        'Đối soát với cổng thanh toán theo ngày hay theo giờ',
        'Khi cổng chính hỏng có tự chuyển sang cổng phụ không',
      ]),
      estimate([
        'Số giao dịch mỗi giây thường rất nhỏ, cái khó là đúng chứ không phải nhanh',
        'Lưu bao lâu theo quy định',
      ]),
      draw([
        'Đơn hàng là một máy trạng thái',
        'Ghi sổ kép: mỗi dòng tiền có hai vế',
        'Nơi nhận webhook, hàng đợi xử lý, việc đối soát chạy định kỳ',
      ]),
      deep([
        'Khoá chống trùng từ trình duyệt tới cổng thanh toán',
        'Gọi cổng bị hết giờ: đã thu tiền hay chưa, hỏi lại thế nào',
        'Kiểm chữ ký webhook, bỏ qua lần gửi trùng và gửi trễ',
      ]),
      trade([
        'Đang chuyển cổng mà cổng cũ báo thành công',
        'Ai được xem dữ liệu thẻ, và vì sao tốt nhất là đừng chạm vào nó',
        'Nhật ký kiểm toán không ai sửa được',
      ]),
    ],
    lessons: ['nha-cung-cap', 'goi-niem-phong', 'chia-khoa-lo'],
    brief: 'ngu-gat',
  },
];
