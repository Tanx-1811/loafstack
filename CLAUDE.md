# Loafstack

Web dạy System Design, CI/CD, bảo mật API bằng mô phỏng xe bánh mì 3D. React 19, TypeScript, Vite, three + @react-three/fiber, zustand. Không có máy chủ.

## Nguyên tắc

- **Mô phỏng là sự thật.** `src/sim/engine.ts` tính mọi thứ, `src/scene/` chỉ vẽ. Đừng thêm hiệu ứng nói điều mà mô phỏng không tính.
- **Một đơn vị thời gian.** Mọi con số trong cảnh là giây nhìn thấy trên màn hình, kể cả độ trễ. Đừng đổi sang ms: khách/giây × giây/ổ phải ra đúng mức bận đang hiện.
- **Nhiệm vụ phải làm được.** Mỗi `Mission` có `demo`; `tests/unit/missions.test.ts` chạy nó với hạt giống 7, 21, 99. Sửa thông số mô phỏng xong luôn chạy `npm test`.
- Bước giảng lại chỉ dò từ khoá (`src/lib/feynman.ts`). Đừng viết chữ khiến người học tưởng nó chấm được đúng sai.
- Chuyện kể không dùng từ chuyên môn; từ chuyên môn để ở bước "Gọi tên".

## Giao diện

Phẳng, một màu nhấn xanh coban, viền mảnh trung tính. Không gradient, không vạch màu ở cạnh, không ô nền sau biểu tượng. Màu lấy từ biến trong `src/styles.css`, màu cảnh lấy từ `src/scene/palette.ts`.

## Lệnh

- `npm run dev` (cổng 5190), `npm test`, `npm run test:e2e` (tự build, cổng 4190), `npm run lint`, `npx tsc -b`.
- Thêm `?debug` trước dấu `#` để có `window.__loafstack` (Session): `skip(20)` tua 20 giây, `act(id)`, `toggleDown(id)`.
- Đổi cảnh thì chạy `npm run screenshots` rồi `npm run brand`.

## Phát hành

CI chỉ được chạy khi người chủ tự đẩy tag `vX.Y.Z` hoặc bấm Run workflow. Hiện chưa có workflow, chưa có remote, chưa chọn giấy phép.
