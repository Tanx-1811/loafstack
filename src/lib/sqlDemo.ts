export interface Row {
  id: number;
  ten: string;
  tien: string;
}

export const ROWS: Row[] = [
  { id: 1024, ten: 'Lan', tien: '45.000đ' },
  { id: 1025, ten: 'Minh', tien: '120.000đ' },
  { id: 1026, ten: "O'Brien", tien: '30.000đ' },
  { id: 1027, ten: 'Hoa', tien: '75.000đ' },
];

export interface Outcome {
  kind: 'rows' | 'dropped' | 'syntax';
  rows: Row[];
  note: string;
}

/**
 * What a database would do with the glued-together query. Only understands the handful
 * of shapes the lab talks about; there is no real database behind it.
 */
export function runGlued(input: string): Outcome {
  if (!input.includes("'"))
    return {
      kind: 'rows',
      rows: ROWS.filter((r) => r.ten === input),
      note: 'Không có dấu nháy nên câu lệnh chưa bị phá.',
    };
  const at = input.indexOf("'");
  const name = input.slice(0, at);
  // Whatever follows the quote is now read as SQL. The query adds one more quote at the end.
  const tail = `${input.slice(at + 1)}'`;
  const comment = tail.search(/--|#/);
  const code = (comment >= 0 ? tail.slice(0, comment) : tail).trim();
  if ((code.match(/'/g)?.length ?? 0) % 2 === 1)
    return {
      kind: 'syntax',
      rows: [],
      note: "Câu lệnh bị gãy vì thừa một dấu nháy: khách họ O'Brien cũng làm sập trang tìm kiếm.",
    };
  if (/^;\s*(drop|delete|truncate)\b/i.test(code))
    return { kind: 'dropped', rows: [], note: 'Một câu lệnh thứ hai đã chạy và xoá cả bảng.' };
  const always = /^or\s+('([^']*)'\s*=\s*'([^']*)'|(\d+)\s*=\s*(\d+)|true)\s*;?$/i.exec(code);
  if (always) {
    const same =
      always[2] !== undefined ? always[2] === always[3] : always[4] !== undefined ? always[4] === always[5] : true;
    if (same) return { kind: 'rows', rows: ROWS, note: 'Điều kiện "hoặc 1 = 1" luôn đúng, nên cả bảng bị trả ra.' };
  }
  if (code === '')
    return { kind: 'rows', rows: ROWS.filter((r) => r.ten === name), note: 'Phần sau bị biến thành ghi chú.' };
  return { kind: 'syntax', rows: [], note: 'Cơ sở dữ liệu báo lỗi cú pháp. Kẻ tấn công sẽ đọc lỗi này và thử tiếp.' };
}

export const runBound = (input: string): Outcome => {
  const rows = ROWS.filter((r) => r.ten === input);
  return {
    kind: 'rows',
    rows,
    note: rows.length ? 'Tìm đúng người có tên này.' : 'Không có ai tên như vậy. Hết chuyện.',
  };
};
