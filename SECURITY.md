# Bảo mật

## Báo lỗi

Đừng kể chi tiết lỗi bảo mật trong issue công khai. Vào mục [Security](https://github.com/Tanx-1811/loafstack/security) của repo, bấm "Report a vulnerability"; chỉ người giữ dự án đọc được. Nếu không thấy nút đó, mở một issue nói rằng bạn cần trao đổi riêng về một lỗi bảo mật, chưa kèm chi tiết.

Dự án miễn phí nên không cam kết thời hạn trả lời. Chỉ bản mới nhất được sửa lỗi.

## App được phép làm gì

- Không ra mạng. Chính sách nội dung trong `src-tauri/tauri.conf.json` chặn mọi địa chỉ ngoài app.
- Trang bên trong chỉ gọi được hai việc của máy: lưu tiến độ, và mở hộp thoại để bạn chọn nơi lưu tệp.
- Không mở được trang khác hay cửa sổ khác.
- Không tài khoản, không gửi dữ liệu đi đâu.

`npm run test:app` kiểm lại những điều này trong cửa sổ thật.

## Các bài học về bảo mật

Phòng thí nghiệm JWT, SQL injection và chữ ký webhook chỉ chạy trong trang, với dữ liệu bịa. Khoá và mật khẩu trong bài đều là ví dụ, không mở được gì.

## Kiểm tra tệp tải về

Xem [docs/cai-dat.md](docs/cai-dat.md#kiểm-tra-tệp-tải-về).
