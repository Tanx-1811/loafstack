# Nhật ký thay đổi

## 0.4.1 (2026-12-31)

- Trang Giới thiệu: phiên bản đang dùng, cách báo lỗi, dữ liệu nằm ở đâu. Mở từ cuối trang chủ, từ Tuỳ chọn hoặc ô tìm nhanh.
- App và trang web mang theo giấy phép của mọi phông chữ, thư viện bên trong.
- Bộ cài có mã kiểm tra SHA-256 và chứng nhận của GitHub rằng tệp được dựng từ mã nguồn công khai này.
- Hướng dẫn góp sức, báo lỗi và báo lỗi bảo mật.

## 0.4.0 (2026-12-30)

- Giao diện mới: giấy trắng đặt trên nền kem, chữ lớn hơn một chút, mọi trang cùng bề rộng và cùng một kiểu khung.
- Chọn màu: 9 bộ có sẵn, hoặc tự phối nền, màu nhấn, mái xe, mặt đất từ bảng màu hay màu bất kỳ. Cất được 6 bộ của riêng bạn.
- Con phố đổi màu cùng giao diện, có ngày, chiều và đêm. Ca trực luôn diễn ra ban đêm.
- Màu nào chọn cũng đọc được: chữ và nút tự đậm lên hoặc nhạt đi cho đủ tương phản. Thêm mức chữ đậm, và cặp xanh dương, cam cho người khó phân biệt đỏ với xanh lá.
- Tuỳ chọn thành ngăn bên cạnh, thấy ngay kết quả khi đổi. Đổi bộ màu được từ ô tìm nhanh. Thêm cỡ chữ nhỏ.
- Sổ tay cho thấy đã học tới đâu, chuỗi ngày dài nhất, và từng dấu mộc còn thiếu bao nhiêu. Tệp tiến độ mang theo cả bộ màu.
- App không bao giờ mở thêm cửa sổ trình duyệt trên Windows.

## 0.3.0 (2026-12-30)

- App viết lại vỏ bằng Rust (Tauri): bộ cài từ hơn 110 MB còn vài MB, một tệp dùng cho mọi máy Mac.
- App ghi tiến độ ra tệp riêng, không còn phụ thuộc bộ nhớ của trình duyệt.
- Điều hướng gọn còn bốn mục: Bài học, Thực hành, Ôn tập, Sổ tay. Trên điện thoại nằm ở thanh dưới cùng.
- Trang chủ cho người đang học: bài dở, thẻ tới hạn, đề và đêm trực kế tiếp, bảy ngày gần nhất.
- Tuỳ chọn mới: cỡ chữ, độ nét cảnh 3D. Cảnh tự giảm nét khi máy vẽ không kịp.
- Nhiệm vụ mở từng cái một nên nút vặn luôn trong tầm mắt; các bước của bài hiện tiến độ.
- Nút và phím F để chỉ xem cảnh phố. Cửa sổ đứng thì nhìn dọc con phố.
- Nhãn trong cảnh không còn đè nhau. Chữ nhỏ được nâng cỡ. Sửa chữ "ỳ" bị rời dấu trên Chrome.

## 0.2.0 (2026-12-30)

- App cài đặt cho Mac (chip Apple và Intel) và Windows, chạy không cần mạng, mở được liên kết `loafstack://`.
- Xưởng: tự dựng hệ thống từ 11 loại món, kéo thả trong cảnh 3D, thử tải, phá từng chỗ, ghim để so hai bản vẽ, 7 đề có chấm điểm.
- Ca trực đêm: 9 sự cố phải tự tìm nguyên nhân, có biên bản và số sao.
- Soi: theo chân từng khách, nhật ký, biểu đồ theo thời gian. Dùng được ở mọi bài.
- Ôn tập: thẻ nhớ lặp lại ngắt quãng, bài thi, phỏng vấn thử có bấm giờ.
- 6 bài học mới: index và N+1, polling và WebSocket, feature flag, đổi cấu trúc dữ liệu không dừng máy, OAuth, quản lý bí mật.
- Tìm nhanh bằng Ctrl K, bảng phím tắt, 12 dấu mộc, chuỗi ngày học, lưu và nạp tiến độ bằng tệp.
- Trang bị lỗi không còn làm trắng cả màn hình.

## 0.1.0 (bản nội bộ)

- 18 bài học: System Design (10), CI/CD (3), bảo mật API (5).
- Mô phỏng hàng đợi theo sự kiện, chạy giống hệt nhau với cùng một hạt giống.
- Cảnh phố 3D dựng bằng mã, có ban ngày và ban đêm.
- Khu "Phố của bạn" với 8 mốc từ 10 tới 100 triệu khách.
- Năm phòng thí nghiệm, từ điển 83 thuật ngữ, sổ tay, liên kết chia sẻ cấu hình.
