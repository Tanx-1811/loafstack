# Cài Loafstack vào máy

Tải bộ cài ở trang [Releases](https://github.com/Tanx-1811/loafstack/releases). App chạy không cần mạng và không gửi gì đi đâu. Tiến độ nằm trên máy bạn.

App chưa có chứng chỉ trả phí của Apple và Microsoft, nên lần đầu mở máy sẽ hỏi lại. Chỉ làm theo các bước dưới nếu bạn lấy tệp từ nơi bạn tin.

## Mac

Cần macOS 13 trở lên.

1. Tải tệp `mac.dmg`. Một tệp dùng cho cả chip Apple lẫn máy Intel.
2. Mở tệp vừa tải, kéo Loafstack vào thư mục Applications.
3. Mở Loafstack. Nếu macOS báo không xác minh được, bấm "Xong".
4. Vào Cài đặt hệ thống, mục "Quyền riêng tư & Bảo mật", kéo xuống dưới, bấm "Vẫn mở" cạnh dòng nhắc tới Loafstack. Chỉ phải làm một lần.

Gỡ: kéo Loafstack trong Applications vào Thùng rác. Muốn xoá cả tiến độ thì xoá thêm thư mục `~/Library/Application Support/app.loafstack`.

## Windows

Cần Windows 10 trở lên, bản 64-bit.

1. Mở tệp `windows-setup.exe`.
2. Nếu hiện khung xanh "Windows đã bảo vệ PC của bạn", bấm "Thông tin thêm" rồi "Vẫn chạy".
3. Chọn nơi cài rồi bấm tiếp. Không cần quyền quản trị.

App dùng WebView2 của Microsoft để hiện trang. Windows 11 và phần lớn máy Windows 10 đã có sẵn. Máy nào chưa có thì bộ cài tự tải về, lúc đó cần mạng.

Gỡ: Cài đặt, Ứng dụng, Loafstack, Gỡ cài đặt. Lúc gỡ có ô để chọn xoá luôn tiến độ. Nếu không chọn, tiến độ vẫn nằm trong `%APPDATA%\app.loafstack`.

## Mang tiến độ sang máy khác

Vào Sổ tay, bấm "Lưu tiến độ ra tệp". Ở máy kia, vào Sổ tay, bấm "Nạp từ tệp".
