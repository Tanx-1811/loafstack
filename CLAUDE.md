# Loafstack

Web dạy System Design, CI/CD, bảo mật API bằng mô phỏng xe bánh mì 3D. React 19, TypeScript, Vite, three + @react-three/fiber, zustand. Không có máy chủ.

## Nguyên tắc

- **Mô phỏng là sự thật.** `src/sim/engine.ts` tính mọi thứ, `src/scene/` chỉ vẽ. Đừng thêm hiệu ứng nói điều mà mô phỏng không tính.
- **Một đơn vị thời gian.** Mọi con số trong cảnh là giây nhìn thấy trên màn hình, kể cả độ trễ. Đừng đổi sang ms: khách/giây × giây/ổ phải ra đúng mức bận đang hiện.
- **Nhiệm vụ phải làm được.** Mỗi `Mission` có `demo`; `tests/unit/missions.test.ts` chạy nó với hạt giống 7, 21, 99. Sửa thông số mô phỏng xong luôn chạy `npm test`.
- Bước giảng lại chỉ dò từ khoá (`src/lib/feynman.ts`). Đừng viết chữ khiến người học tưởng nó chấm được đúng sai.
- Chuyện kể không dùng từ chuyên môn; từ chuyên môn để ở bước "Gọi tên".

- **Đề và ca trực cũng phải làm được.** Đề trong `src/workshop/briefs.ts` có `start` (phải trượt) và `solution` (phải đạt). Đêm trong `src/oncall/nights.ts` chỉ khỏi bằng đúng `fix`, để mặc hoặc chữa sai thì không. Đã có kiểm thử cho cả hai.
- Vị trí món trong xưởng không được đổi kết quả: thời gian đi đường cố định qua `World.hop`.
- Trường mới trong `src/state/progress.ts` phải có mặc định, và phải thêm vào `readBackup`.

## App máy tính

`src-tauri/` là vỏ Rust (Tauri 2), nhúng `dist/`. Trang không ra mạng (CSP trong `tauri.conf.json`) và chỉ gọi được hai lệnh `save_progress`, `save_file` (`capabilities/main.json`, `build.rs`); đừng nới. Phần trang nói chuyện với app nằm ở `src/lib/native.ts`.

- Tiến độ trong app: `localStorage` cộng tệp `progress.json` trong thư mục dữ liệu; bản nào mới hơn thì dùng, quyết định trước khi trang chạy.
- macOS không có công cụ lái WebView từ ngoài, nên `npm run test:app` dựng bản có tính năng `selftest`, chạy `src-tauri/selftest/check.js` trong cửa sổ thật rồi đọc báo cáo. Tính năng này không bao giờ có trong bản phát hành.
- Dmg tự ghép bằng `hdiutil` trong `scripts/app.mjs`, bố cục cửa sổ lấy từ `src-tauri/dmg/window.DS_Store`; không điều khiển Finder.
- Ký ad-hoc: không dùng chứng chỉ có sẵn trong keychain của máy.
- Phiên bản chỉ sửa ở `package.json`.

## Giao diện

Phẳng, giấy trắng (`.sheet`) trên nền kem, một màu nhấn, viền mảnh trung tính. Không gradient, không vạch màu ở cạnh, không ô nền sau biểu tượng. Chữ nhỏ nhất 0.875rem. Dùng `rem` để cỡ chữ trong Tuỳ chọn có tác dụng.

Mọi màu của trang tính từ một `Look` trong `src/state/look.ts` (`tokens`), màu cảnh tính từ cùng `Look` đó trong `src/scene/palette.ts`. Trong CSS chỉ dùng biến; khối `:root` là kết quả của `DEFAULT_LOOK`, `tests/unit/look.test.ts` báo khi lệch. Người dùng chọn được màu bất kỳ, nên đừng viết chữ gọi tên màu của xe, và màu mới phải qua `readable` để đủ tương phản.

Màu mái xe đổi qua uniform của shader (`role` trong `src/scene/parts.ts`), không dựng lại hình.

Trang chỉ để đọc dùng `Page` trong `src/ui/bits.tsx`; trang có cảnh phố dùng khung `Split`. Mục mới trong thanh điều hướng: đừng, chỉ có bốn chỗ; đặt nó vào Thực hành hoặc Ôn tập.

## Lệnh

- `npm run dev` (cổng 5190), `npm test`, `npm run test:e2e` (tự build, cổng 5191), `npm run test:rust`, `npm run test:app` (mở cửa sổ thật), `npm run lint`, `npx tsc -b`.
- `npm run app:mac`, `npm run app:win`: ra `release/` (không commit).
- Thêm `?debug` trước dấu `#` để có `window.__loafstack` (Session): `skip(20)` tua 20 giây, `act(id)`, `toggleDown(id)`.
- Đổi cảnh thì chạy `npm run screenshots` rồi `npm run brand`.

## Phát hành

CI chỉ được chạy khi người chủ tự đẩy tag `vX.Y.Z` hoặc bấm Run workflow. Workflow là `.github/workflows/release.yml`. Repo công khai Tanx-1811/loafstack, miễn phí, giấy phép MIT.

Đổi thư viện npm hoặc crate thì chạy `npm run licenses` rồi commit `public/giay-phep.txt` và `src/lib/libraries.json`: bộ cài phải mang theo giấy phép của những thứ bên trong. App không mở được liên kết ngoài, nên trang Giới thiệu đưa nút chép địa chỉ thay vào đó.

Chỉ vỏ app viết bằng Rust. Mô phỏng giữ TypeScript: đo được 0,0013 ms mỗi khung hình, chuyển sang Rust không nhanh hơn mà mất phần dùng chung với web.
