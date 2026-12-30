/** What an error code means to somebody standing in the queue. */
export const REASONS: Record<string, string> = {
  '401': 'thẻ không hợp lệ',
  '403': 'không có quyền',
  '404': 'không tìm thấy đơn',
  '429': 'hết phiếu',
  '500': 'gặp bản lỗi',
  '502': 'phía sau báo hỏng',
  '503': 'hết chỗ hoặc xe sập',
  '504': 'gọi mãi không ai trả lời',
  '507': 'kho hết giấy để ghi',
  timeout: 'chờ quá lâu',
};
