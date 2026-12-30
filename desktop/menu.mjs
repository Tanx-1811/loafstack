import { Menu } from 'electron';

const PLACES = [
  ['Bài học', '#/'],
  ['Phố của bạn', '#/pho'],
  ['Xưởng', '#/xuong'],
  ['Ca trực đêm', '#/ca-truc'],
  ['Ôn tập', '#/on-tap'],
  ['Từ điển', '#/tu-dien'],
  ['Sổ tay', '#/so-tay'],
];

/** `go(route)` opens a page of the app; `press(key)` types a shortcut into it. */
export function buildMenu({ go, press }) {
  const mac = process.platform === 'darwin';
  return Menu.buildFromTemplate([
    ...(mac
      ? [
          {
            label: 'Loafstack',
            submenu: [
              { role: 'about', label: 'Giới thiệu Loafstack' },
              { type: 'separator' },
              { role: 'hide', label: 'Ẩn Loafstack' },
              { role: 'hideOthers', label: 'Ẩn ứng dụng khác' },
              { role: 'unhide', label: 'Hiện tất cả' },
              { type: 'separator' },
              { role: 'quit', label: 'Thoát Loafstack' },
            ],
          },
        ]
      : []),
    {
      label: 'Sửa',
      submenu: [
        { role: 'undo', label: 'Hoàn tác' },
        { role: 'redo', label: 'Làm lại' },
        { type: 'separator' },
        { role: 'cut', label: 'Cắt' },
        { role: 'copy', label: 'Sao chép' },
        { role: 'paste', label: 'Dán' },
        { role: 'selectAll', label: 'Chọn tất cả' },
      ],
    },
    {
      label: 'Đi tới',
      submenu: [
        { label: 'Tìm nhanh…', accelerator: 'CmdOrCtrl+K', registerAccelerator: false, click: () => press('k') },
        { type: 'separator' },
        ...PLACES.map(([label, route], i) => ({ label, accelerator: `CmdOrCtrl+${i + 1}`, click: () => go(route) })),
      ],
    },
    {
      label: 'Xem',
      submenu: [
        { role: 'zoomIn', label: 'Phóng to', accelerator: 'CmdOrCtrl+=' },
        { role: 'zoomOut', label: 'Thu nhỏ' },
        { role: 'resetZoom', label: 'Cỡ gốc' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
        { role: 'reload', label: 'Tải lại' },
      ],
    },
    {
      label: 'Cửa sổ',
      submenu: [
        { role: 'minimize', label: 'Thu xuống' },
        ...(mac ? [{ role: 'close', label: 'Đóng cửa sổ' }] : [{ role: 'quit', label: 'Thoát' }]),
      ],
    },
  ]);
}
