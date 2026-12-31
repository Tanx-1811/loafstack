![Loafstack: từ 10 tới 100 triệu khách, bằng một xe bánh mì](docs/brand/banner.png)

# Loafstack

Học **System Design, CI/CD và bảo mật API** bằng cách vận hành một xe bánh mì 3D, từ 10 khách tới 100 triệu khách mỗi ngày. Miễn phí, mã nguồn mở, tiếng Việt, không cần tài khoản. Chạy trong trình duyệt hoặc cài thành app trên Mac và Windows.

Mỗi bài có một mô phỏng hàng đợi chạy thật phía sau. Bạn vặn nút, đánh sập một xe, và hàng người trên phố phản ứng theo đúng quy luật của hệ thống thật. Cảnh 3D chỉ vẽ lại những gì mô phỏng tính ra, không có đoạn nào dựng sẵn.

![Một bài học: tủ giữ nóng](docs/screenshots/bai-hoc.png)

## Có gì bên trong

- **24 bài học**: 12 bài System Design, 5 bài CI/CD, 7 bài bảo mật API.
- **Bốn bước mỗi bài**, theo cách học của Richard Feynman: nghe chuyện, nghịch, gọi đúng tên, rồi tự giảng lại.
- **Nhiệm vụ có chấm tự động**, kèm gợi ý và nút "Làm mẫu" để xem lời giải chạy trước mắt.
- **Phố của bạn**: khu tự xây với 8 mốc, mỗi mốc có trần chi phí.
- **Xưởng**: tự đặt 11 loại món, tự nối đường, rồi thử tải tới khi gãy, phá từng chỗ, giải 7 đề có chấm điểm. So được hai bản vẽ trên cùng biểu đồ.
- **Ca trực đêm**: 9 đêm sự cố. Bạn chỉ nghe khách kêu gì, còn nguyên nhân phải tự tìm; xong đêm nào có biên bản đêm đó.
- **Soi**: theo chân từng khách để thấy họ mất thời gian ở đâu, đọc nhật ký, xem biểu đồ theo thời gian.
- **Ôn tập**: thẻ nhớ tự hẹn ngày quay lại, bài thi trộn câu hỏi, 5 đề phỏng vấn có bấm giờ.
- **5 phòng thí nghiệm**: tính số máy, cộng dồn số 9, sửa JWT, SQL injection, chữ ký webhook. JWT và HMAC dùng mật mã thật của trình duyệt.
- **Nút Tiệm / Kỹ thuật**: đổi mọi nhãn giữa tên trong câu chuyện và thuật ngữ trong nghề.
- **Chỗ học hôm nay**: mở lại là thấy bài đang dở, số thẻ tới hạn, đề và đêm trực tiếp theo, bảy ngày gần nhất.
- **Chọn màu**: 9 bộ có sẵn, hoặc tự phối nền, màu nhấn, mái xe, mặt đất, giờ trong phố, rồi cất lại làm bộ của mình. Chọn màu nào chữ cũng tự chỉnh cho đủ tương phản.
- **Hiển thị**: bốn cỡ chữ, sáng hoặc tối, chữ đậm hơn, màu báo hiệu cho người khó phân biệt đỏ với xanh lá, độ nét của cảnh 3D. Mặc định cảnh tự giảm nét khi máy vẽ không kịp.
- **Tìm nhanh** bằng Ctrl K, từ điển 115 thuật ngữ tìm được không dấu, sổ tay tải về dạng Markdown, 12 dấu mộc, và liên kết chia sẻ đúng cấu hình đang chạy.
- **Lưu tiến độ ra tệp** để mang sang máy khác.
- Giao diện sáng và tối, dùng được bằng bàn phím và trên điện thoại. Máy không có WebGL vẫn học được bằng danh sách.

![Trang chủ của người đang học](docs/screenshots/hom-nay.png)

| Ban đêm trên phố                                 | Phòng thí nghiệm SQL                                       |
| ------------------------------------------------ | ---------------------------------------------------------- |
| ![Phố ban đêm](docs/screenshots/pho-ban-dem.png) | ![Phòng thí nghiệm](docs/screenshots/phong-thi-nghiem.png) |

![Chọn màu cho trang và cho con phố](docs/screenshots/chon-mau.png)

| Xưởng, thử tải tới khi gãy           | Ca trực, soi một khách                   |
| ------------------------------------ | ---------------------------------------- |
| ![Xưởng](docs/screenshots/xuong.png) | ![Ca trực](docs/screenshots/ca-truc.png) |

## Cài thành app

Tải bộ cài cho Mac và Windows ở trang [Releases](https://github.com/Tanx-1811/loafstack/releases). Trang đó chưa có bản nào thì tự đóng gói theo cách bên dưới. App chạy hoàn toàn không cần mạng. Cách cài, cách qua cảnh báo lần đầu mở và cách kiểm tra tệp tải về: [docs/cai-dat.md](docs/cai-dat.md).

Vỏ app viết bằng Rust (Tauri), dùng bộ hiện trang có sẵn của hệ điều hành nên bộ cài chỉ vài MB. Trang bên trong không ra mạng, và chỉ gọi được đúng hai việc của máy: lưu tiến độ, mở hộp thoại lưu tệp.

Tự đóng gói từ mã nguồn, cần thêm [Rust](https://rustup.rs):

```bash
npm run app        # mở thử, không đóng gói
npm run app:mac    # release/Loafstack-<bản>-mac.dmg, chạy cả chip Apple và Intel
npm run app:win    # release/Loafstack-<bản>-windows-setup.exe
```

Đóng gói bản Windows ngay trên Mac cũng được, sau khi `brew install mingw-w64 makensis`.

## Chạy trong trình duyệt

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
| I         | Mở ngăn Soi              |
| F         | Chỉ xem cảnh phố         |
| Ctrl K    | Tìm nhanh                |
| ?         | Xem mọi phím tắt         |
| Esc       | Đóng thẻ thông tin       |

## Những điều nên biết

- Con số trong mô phỏng được thu nhỏ và quay chậm khoảng 10 lần so với máy chủ thật để mắt theo kịp. Chúng cho thấy quy luật, không thay cho việc đo trên hệ thống của bạn.
- Bước "Giảng lại" chỉ dò xem bài viết có nhắc tới các ý chính hay chưa. Nó không hiểu nội dung và không chấm đúng sai.
- Phòng thí nghiệm SQL mô phỏng vài dạng câu lệnh, không có cơ sở dữ liệu thật.
- Tiến độ và ghi chép chỉ nằm trên máy đang dùng (`localStorage`; bản app ghi thêm ra một tệp). Bản web và bản app giữ riêng; muốn chuyển thì lưu ra tệp trong Sổ tay.
- App chưa ký bằng chứng chỉ trả phí của Apple hay Microsoft, nên lần đầu mở máy sẽ cảnh báo.

## Thêm một bài mới

Một bài là một đối tượng `Lesson` trong `src/lessons/`, gồm bản đồ phố, các nút vặn, nhiệm vụ và phần chữ. Xem `src/lessons/system-a.ts` làm mẫu, rồi khai báo trong `src/lessons/index.ts`.

Mỗi nhiệm vụ phải kèm một lời giải `demo`. Bộ kiểm thử chạy lời giải đó với ba hạt giống ngẫu nhiên khác nhau, nên không thể lỡ tay thêm một nhiệm vụ không làm được.

## Kiểm thử

```bash
npm test              # mô phỏng, lời giải từng nhiệm vụ, nội dung
npm run test:e2e      # trình duyệt thật, kèm quét khả năng tiếp cận
npm run test:rust     # vỏ app: định dạng, soát lỗi, kiểm thử
npm run test:app      # app tự kiểm tra trong cửa sổ thật
npm run lint
npm run screenshots   # chụp lại ảnh trong docs/screenshots
npm run brand         # vẽ lại biểu tượng và ảnh bìa
npm run licenses      # gom lại giấy phép sau khi đổi thư viện
```

Lần đầu chạy kiểm thử trình duyệt cần `npx playwright install chromium webkit`.

## Phát hành

Quy trình `.github/workflows/release.yml` chỉ chạy khi có người đẩy tag `vX.Y.Z` hoặc bấm Run workflow. Nó kiểm thử rồi đóng gói trên máy Mac và máy Windows thật; nếu chạy từ tag thì tạo sẵn một bản nháp trong mục Releases để xem lại trước khi công bố, kèm mã SHA-256 và chứng nhận nguồn gốc của từng tệp.

## Góp sức

Báo lỗi, chỉ ra chỗ giải thích sai, hay thêm bài mới đều được: [CONTRIBUTING.md](CONTRIBUTING.md). Lỗi bảo mật thì báo riêng theo [SECURITY.md](SECURITY.md).

## Giấy phép

[MIT](LICENSE): được dùng, sửa và chia sẻ lại, kể cả cho mục đích thương mại, miễn là giữ dòng bản quyền.

Phông chữ Bricolage Grotesque, Be Vietnam Pro và JetBrains Mono theo giấy phép SIL Open Font License. Giấy phép của mọi phông chữ và thư viện đi kèm nằm trong [public/giay-phep.txt](public/giay-phep.txt), và xem được trong trang Giới thiệu của app.
