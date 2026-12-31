# Góp sức cho Loafstack

Cảm ơn bạn đã ghé. Sửa một lỗi chính tả hay chỉ ra một chỗ giải thích sai cũng quý như thêm một bài mới.

## Không cần biết lập trình

Mở một [issue](https://github.com/Tanx-1811/loafstack/issues/new/choose): báo lỗi, hoặc góp ý nội dung bài học. Lỗi bảo mật thì xem [SECURITY.md](SECURITY.md).

## Sửa mã

Cần Node.js 22.12 trở lên. Chỉ khi đụng tới vỏ app mới cần thêm [Rust](https://rustup.rs).

```bash
npm install
npm run dev        # http://localhost:5190
```

Việc lớn, như thêm bài hay đổi cách mô phỏng, nên mở issue bàn trước để khỏi mất công. Gửi pull request vào nhánh `main`, mỗi pull request một việc.

Repo không tự chạy kiểm thử trên pull request, nên bạn chạy giúp trên máy mình trước khi gửi:

```bash
npm run lint && npx tsc -b && npm test
npm run test:e2e   # khi đụng tới giao diện; lần đầu cần npx playwright install chromium webkit
npm run test:rust  # khi đụng tới src-tauri/
npm run licenses   # khi thêm, bớt hoặc nâng thư viện
```

## Vài điều giữ chung

- **Mô phỏng là sự thật.** `src/sim/` tính, `src/scene/` chỉ vẽ lại. Đừng thêm hiệu ứng nói điều mà mô phỏng không tính.
- **Nhiệm vụ nào cũng phải làm được.** Kèm lời giải `demo`; kiểm thử sẽ chạy nó với ba hạt giống ngẫu nhiên.
- **Chuyện kể không dùng từ chuyên môn.** Thuật ngữ để dành cho bước "Gọi tên".
- **Giao diện phẳng.** Màu lấy từ biến trong `src/styles.css`, chữ không nhỏ hơn 0.875rem, dùng được bằng bàn phím.
- **App không ra mạng.** Không thêm theo dõi, quảng cáo hay lệnh mới từ trang gọi xuống máy.

Cách thêm một bài mới nằm trong [README](README.md#thêm-một-bài-mới).

## Giấy phép

Phần bạn đóng góp được phát hành theo [MIT](LICENSE) như phần còn lại. Chỉ gửi nội dung do bạn viết hoặc có quyền chia sẻ; đừng chép bài từ khoá học hay sách khác.

Cứ nói chuyện tử tế với nhau, nhất là với người mới.
