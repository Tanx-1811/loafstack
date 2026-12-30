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

`desktop/` là vỏ Electron, phục vụ `dist/` qua `app://loafstack/`. Trang không được chạm vào máy và không ra mạng (CSP trong `desktop/files.mjs`); đừng nới. Trong `main.mjs` không được `await app.whenReady()` ở cấp ngoài cùng, app sẽ treo. Ký ad-hoc: không dùng chứng chỉ có sẵn trong keychain của máy.

## Giao diện

Phẳng, một màu nhấn xanh coban, viền mảnh trung tính. Không gradient, không vạch màu ở cạnh, không ô nền sau biểu tượng. Màu lấy từ biến trong `src/styles.css`, màu cảnh lấy từ `src/scene/palette.ts`.

## Lệnh

- `npm run dev` (cổng 5190), `npm test`, `npm run test:e2e` (tự build, cổng 4190), `npm run test:app` (mở cửa sổ thật), `npm run lint`, `npx tsc -b`.
- `npm run app:mac`, `npm run app:win`: ra `release/` (không commit).
- Thêm `?debug` trước dấu `#` để có `window.__loafstack` (Session): `skip(20)` tua 20 giây, `act(id)`, `toggleDown(id)`.
- Đổi cảnh thì chạy `npm run screenshots` rồi `npm run brand`.

## Phát hành

CI chỉ được chạy khi người chủ tự đẩy tag `vX.Y.Z` hoặc bấm Run workflow. Workflow là `.github/workflows/release.yml`. Repo công khai Tanx-1811/loafstack. Chưa chọn giấy phép.

Đã cân nhắc viết lại bằng Rust (2026-12-30) và không làm: mô phỏng chỉ tốn 0,0013 ms mỗi khung hình, 97% dung lượng app là Chromium.
