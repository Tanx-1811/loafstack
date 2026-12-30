![Loafstack: từ 10 tới 100 triệu khách, bằng một xe bánh mì](docs/brand/banner.png)

# Loafstack

Học **System Design, CI/CD và bảo mật API** bằng cách vận hành một xe bánh mì 3D, từ 10 khách tới 100 triệu khách mỗi ngày. Tiếng Việt, chạy ngay trong trình duyệt, không cần tài khoản.

Mỗi bài có một mô phỏng hàng đợi chạy thật phía sau. Bạn vặn nút, đánh sập một xe, và hàng người trên phố phản ứng theo đúng quy luật của hệ thống thật. Cảnh 3D chỉ vẽ lại những gì mô phỏng tính ra, không có đoạn nào dựng sẵn.

![Một bài học: tủ giữ nóng](docs/screenshots/bai-hoc.png)

## Có gì bên trong

- **18 bài học**: 10 bài System Design, 3 bài CI/CD, 5 bài bảo mật API.
- **Bốn bước mỗi bài**, theo cách học của Richard Feynman: nghe chuyện, nghịch, gọi đúng tên, rồi tự giảng lại.
- **Nhiệm vụ có chấm tự động**, kèm gợi ý và nút "Làm mẫu" để xem lời giải chạy trước mắt.
- **Phố của bạn**: khu tự xây với 8 mốc, mỗi mốc có trần chi phí.
- **5 phòng thí nghiệm**: tính số máy, cộng dồn số 9, sửa JWT, SQL injection, chữ ký webhook. JWT và HMAC dùng mật mã thật của trình duyệt.
- **Nút Tiệm / Kỹ thuật**: đổi mọi nhãn giữa tên trong câu chuyện và thuật ngữ trong nghề.
- **Từ điển** tìm được không dấu, **sổ tay** tải về dạng Markdown, và liên kết chia sẻ đúng cấu hình đang chạy.
- Giao diện sáng và tối, dùng được bằng bàn phím và trên điện thoại. Máy không có WebGL vẫn học được bằng danh sách.

| Ban đêm trên phố                                 | Phòng thí nghiệm SQL                                       |
| ------------------------------------------------ | ---------------------------------------------------------- |
| ![Phố ban đêm](docs/screenshots/pho-ban-dem.png) | ![Phòng thí nghiệm](docs/screenshots/phong-thi-nghiem.png) |

## Chạy thử

Cần Node.js 22.12 trở lên.

```bash
npm install
npm run dev        # http://localhost:5190
```

`npm run build` tạo thư mục `dist/` gồm toàn tệp tĩnh, đặt lên máy chủ tĩnh nào cũng chạy, kể cả trong thư mục con.

## Phím tắt

| Phím      | Việc                     |
| --------- | ------------------------ |
| Phím cách | Dừng hoặc chạy tiếp      |
| R         | Dọn sạch khách, chạy lại |
| C         | Đưa góc nhìn về ban đầu  |
| Esc       | Đóng thẻ thông tin       |

## Những điều nên biết

- Con số trong mô phỏng được thu nhỏ và quay chậm khoảng 10 lần so với máy chủ thật để mắt theo kịp. Chúng cho thấy quy luật, không thay cho việc đo trên hệ thống của bạn.
- Bước "Giảng lại" chỉ dò xem bài viết có nhắc tới các ý chính hay chưa. Nó không hiểu nội dung và không chấm đúng sai.
- Phòng thí nghiệm SQL mô phỏng vài dạng câu lệnh, không có cơ sở dữ liệu thật.
- Tiến độ và ghi chép nằm trong `localStorage` của trình duyệt. Xoá dữ liệu trình duyệt là mất.

## Thêm một bài mới

Một bài là một đối tượng `Lesson` trong `src/lessons/`, gồm bản đồ phố, các nút vặn, nhiệm vụ và phần chữ. Xem `src/lessons/system-a.ts` làm mẫu, rồi khai báo trong `src/lessons/index.ts`.

Mỗi nhiệm vụ phải kèm một lời giải `demo`. Bộ kiểm thử chạy lời giải đó với ba hạt giống ngẫu nhiên khác nhau, nên không thể lỡ tay thêm một nhiệm vụ không làm được.

## Kiểm thử

```bash
npm test              # mô phỏng, lời giải từng nhiệm vụ, nội dung
npm run test:e2e      # trình duyệt thật, kèm quét khả năng tiếp cận
npm run lint
npm run screenshots   # chụp lại ảnh trong docs/screenshots
npm run brand         # vẽ lại biểu tượng và ảnh bìa
```

Lần đầu chạy kiểm thử trình duyệt cần `npx playwright install chromium`.
