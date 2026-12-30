import { useEffect, useState, type ReactNode } from 'react';
import type { LabId } from '../lessons/types.ts';
import { canSign, decodePart, encodePart, hmacHex, jwtSignature } from '../lib/crypto.ts';
import { runBound, runGlued, type Outcome } from '../lib/sqlDemo.ts';

const vn = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const vnRound = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

function LabFrame({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <section className="lab">
      <h3>{title}</h3>
      <p>{lead}</p>
      {children}
    </section>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <span className="field-box">
        <input
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
        />
        {suffix && <i>{suffix}</i>}
      </span>
    </label>
  );
}

function Capacity() {
  const [users, setUsers] = useState(1_000_000);
  const [each, setEach] = useState(5);
  const [peak, setPeak] = useState(3);
  const [time, setTime] = useState(80);
  const [workers, setWorkers] = useState(16);
  const average = (users * each) / 86_400;
  const top = average * peak;
  const perMachine = (workers * 1000) / time;
  const machines = Math.max(1, Math.ceil(top / (perMachine * 0.7)));
  return (
    <LabFrame title="Tính nhẩm số máy" lead="Đổi các con số để ước lượng cho sản phẩm của chính bạn.">
      <div className="lab-grid">
        <NumberField label="Khách mỗi ngày" value={users} step={1000} onChange={setUsers} />
        <NumberField label="Yêu cầu mỗi khách" value={each} onChange={setEach} />
        <NumberField label="Giờ cao điểm gấp" value={peak} step={0.5} onChange={setPeak} suffix="lần" />
        <NumberField label="Xử lý một yêu cầu" value={time} onChange={setTime} suffix="ms" />
        <NumberField label="Xử lý cùng lúc mỗi máy" value={workers} onChange={setWorkers} />
      </div>
      <dl className="lab-result">
        <div>
          <dt>Trung bình</dt>
          <dd>{vn.format(average)} yêu cầu/giây</dd>
        </div>
        <div>
          <dt>Cao điểm</dt>
          <dd>{vn.format(top)} yêu cầu/giây</dd>
        </div>
        <div>
          <dt>Sức một máy</dt>
          <dd>{vn.format(perMachine)} yêu cầu/giây</dd>
        </div>
        <div className="strong">
          <dt>Cần khoảng, chừa 30%</dt>
          <dd>{vnRound.format(machines)} máy</dd>
        </div>
      </dl>
    </LabFrame>
  );
}

const NINES = [99, 99.5, 99.9, 99.95, 99.99];

function downtime(share: number): string {
  const minutes = share * 30 * 24 * 60;
  if (minutes >= 60) return `${vn.format(minutes / 60)} giờ`;
  if (minutes >= 1) return `${vn.format(minutes)} phút`;
  return `${vn.format(minutes * 60)} giây`;
}

function Nines() {
  const [each, setEach] = useState(99.9);
  const [chain, setChain] = useState(5);
  const [copies, setCopies] = useState(1);
  const one = 1 - (1 - each / 100) ** copies;
  const all = one ** chain;
  return (
    <LabFrame
      title="Các con số 9 cộng dồn thế nào"
      lead="Một yêu cầu phải đi qua nhiều phần, phần nào hỏng cũng là hỏng. Thêm bản dự phòng cho mỗi phần rồi xem."
    >
      <div className="lab-grid">
        <label className="field">
          <span>Mỗi phần sống được</span>
          <span className="field-box">
            <select value={each} onChange={(e) => setEach(Number(e.target.value))}>
              {NINES.map((n) => (
                <option key={n} value={n}>
                  {String(n).replace('.', ',')}%
                </option>
              ))}
            </select>
          </span>
        </label>
        <NumberField label="Số phần nối tiếp" value={chain} max={50} onChange={(v) => setChain(Math.min(50, v))} />
        <NumberField label="Số bản của mỗi phần" value={copies} max={4} onChange={(v) => setCopies(Math.min(4, v))} />
      </div>
      <dl className="lab-result">
        <div className="strong">
          <dt>Cả hệ thống sống</dt>
          <dd>{(all * 100).toFixed(all > 0.9999 ? 5 : 3).replace('.', ',')}%</dd>
        </div>
        <div className="strong">
          <dt>Ngừng mỗi tháng</dt>
          <dd>{downtime(1 - all)}</dd>
        </div>
      </dl>
      <p className="lab-note">
        Phép tính này coi các bản hỏng độc lập với nhau. Ngoài đời, một lần phát hành lỗi có thể hạ mọi bản cùng lúc.
      </p>
    </LabFrame>
  );
}

const SECRET = 'nuoc-sot-gia-truyen';
const HEADER = encodePart('{"alg":"HS256","typ":"JWT"}');

function NeedsHttps({ children }: { children: ReactNode }) {
  if (canSign()) return children;
  return (
    <p className="lab-note">
      Phần này cần trang chạy trên HTTPS hoặc localhost để dùng được bộ mã hoá của trình duyệt.
    </p>
  );
}

function Jwt() {
  const original = '{\n  "ten": "Lan",\n  "role": "khach"\n}';
  const [payload, setPayload] = useState(original);
  const [state, setState] = useState<{ token: string; right: string } | null>(null);
  const [resign, setResign] = useState(false);

  useEffect(() => {
    if (!canSign()) return;
    let live = true;
    void (async () => {
      const issued = await jwtSignature(SECRET, HEADER, encodePart(original));
      const right = await jwtSignature(SECRET, HEADER, encodePart(payload));
      const forged = await jwtSignature('doan-bua', HEADER, encodePart(payload));
      const signature = payload === original ? issued : resign ? forged : issued;
      if (live) setState({ token: `${HEADER}.${encodePart(payload)}.${signature}`, right });
    })();
    return () => {
      live = false;
    };
  }, [payload, resign]);

  const [h = '', p = '', sig = ''] = state?.token.split('.') ?? [];
  const valid = sig !== '' && sig === state?.right;
  return (
    <LabFrame
      title="Phòng thí nghiệm: sửa thử một JWT"
      lead="Bạn là khách, cầm thẻ của mình. Thử đổi role thành quan-ly rồi xem máy chủ nói gì."
    >
      <NeedsHttps>
        <label className="field">
          <span>Nội dung thẻ (phần giữa, ai cũng đọc và sửa được)</span>
          <textarea rows={4} spellCheck={false} value={payload} onChange={(e) => setPayload(e.target.value)} />
        </label>
        <div className="lab-buttons">
          <button
            type="button"
            className="button button-small"
            onClick={() => setPayload(original.replace('khach', 'quan-ly'))}
          >
            Đổi thành quản lý
          </button>
          <button type="button" className="button button-small" onClick={() => setPayload(original)}>
            Trả về như cũ
          </button>
          <label className="check">
            <input type="checkbox" checked={resign} onChange={(e) => setResign(e.target.checked)} /> Tự ký lại bằng khoá
            đoán bừa
          </label>
        </div>
        <p className="token" aria-label="Token">
          <span className="t1">{h}</span>.<span className="t2">{p}</span>.<span className="t3">{sig}</span>
        </p>
        <p className="lab-note">Giải mã phần giữa mà không cần khoá: {p ? decodePart(p).replace(/\s+/g, ' ') : '…'}</p>
        <Verdict
          ok={valid}
          good="200: chữ ký khớp, thẻ do tiệm phát và chưa bị sửa."
          bad="401: chữ ký không khớp. Không có khoá bí mật thì không ký lại được."
        />
      </NeedsHttps>
    </LabFrame>
  );
}

function Verdict({ ok, good, bad }: { ok: boolean; good: string; bad: string }) {
  return (
    <p className={`verdict ${ok ? 'ok' : 'bad'}`} role="status">
      {ok ? good : bad}
    </p>
  );
}

const SQL_TRIES = [
  { label: 'Khách bình thường', text: 'Lan' },
  { label: "Khách họ O'Brien", text: "O'Brien" },
  { label: 'Xem hết sổ', text: "x' OR '1'='1" },
  { label: 'Đốt sổ', text: "x'; DROP TABLE hoa_don; --" },
];

function Sql() {
  const [text, setText] = useState('Lan');
  const glued = runGlued(text);
  const bound = runBound(text);
  return (
    <LabFrame
      title="Phòng thí nghiệm: một ô nhập, hai cách xử lý"
      lead="Gõ gì đó vào ô tên khách. Không có cơ sở dữ liệu thật ở đây, chỉ là mô phỏng vài tình huống trong trình duyệt của bạn."
    >
      <label className="field">
        <span>Tên khách</span>
        <input
          type="text"
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="lab-buttons">
        {SQL_TRIES.map((t) => (
          <button key={t.label} type="button" className="button button-small" onClick={() => setText(t.text)}>
            {t.label}
          </button>
        ))}
      </div>
      <h4>Nối chuỗi</h4>
      <pre className="query">
        SELECT * FROM hoa_don WHERE ten = '<mark>{text}</mark>'
      </pre>
      <Result outcome={glued} />
      <h4>Tham số hoá</h4>
      <pre className="query">
        SELECT * FROM hoa_don WHERE ten = $1{'\n'}$1 = <mark>{JSON.stringify(text)}</mark>
      </pre>
      <Result outcome={bound} />
    </LabFrame>
  );
}

function Result({ outcome }: { outcome: Outcome }) {
  const calm = outcome.kind === 'rows' && outcome.rows.length <= 1;
  return (
    <div className={`verdict ${calm ? 'ok' : 'bad'}`}>
      <p>{outcome.note}</p>
      {outcome.rows.length > 0 && (
        <ul>
          {outcome.rows.map((r) => (
            <li key={r.id}>
              {r.id}, {r.ten}, {r.tien}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Hmac() {
  const original = '{"ma":"sk_88","don":88,"tien":500000}';
  const [message, setMessage] = useState(original);
  const [sent, setSent] = useState('');
  const [now, setNow] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    if (!canSign()) return;
    let live = true;
    void Promise.all([hmacHex(SECRET, original), hmacHex(SECRET, message)]).then(([a, b]) => {
      if (!live) return;
      setSent(a);
      setNow(b);
    });
    return () => {
      live = false;
    };
  }, [message]);

  const valid = sent !== '' && sent === now;
  const deliver = () => {
    const id = /"ma"\s*:\s*"([^"]+)"/.exec(message)?.[1] ?? '?';
    const seen = log.some((l) => l.includes(`Giao bánh cho ${id}.`));
    const line = !valid
      ? 'Từ chối: chữ ký sai.'
      : remember && seen
        ? `Bỏ qua: ${id} đã nhận rồi.`
        : `Giao bánh cho ${id}.`;
    setLog((l) => [...l.slice(-4), line]);
  };
  return (
    <LabFrame
      title="Phòng thí nghiệm: con dấu và tờ giấy lặp"
      lead="Ngân hàng đã ký tờ giấy bên dưới. Sửa một ký tự rồi gửi, sau đó trả về như cũ và gửi hai lần."
    >
      <NeedsHttps>
        <label className="field">
          <span>Nội dung giấy báo</span>
          <textarea rows={2} spellCheck={false} value={message} onChange={(e) => setMessage(e.target.value)} />
        </label>
        <dl className="hashes">
          <div>
            <dt>Chữ ký đi kèm</dt>
            <dd>{sent.slice(0, 32)}…</dd>
          </div>
          <div>
            <dt>Tiệm tự tính lại</dt>
            <dd className={valid ? 'ok' : 'bad'}>{now.slice(0, 32)}…</dd>
          </div>
        </dl>
        <div className="lab-buttons">
          <button type="button" className="button button-small button-main" onClick={deliver}>
            Gửi tới tiệm
          </button>
          <button
            type="button"
            className="button button-small"
            onClick={() => setMessage(original.replace('500000', '900000'))}
          >
            Sửa số tiền
          </button>
          <button type="button" className="button button-small" onClick={() => setMessage(original)}>
            Trả về như cũ
          </button>
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Ghi nhớ mã đã
            nhận
          </label>
        </div>
        <ol className="log" aria-live="polite">
          {log.length ? log.map((l, i) => <li key={i}>{l}</li>) : <li>Chưa có tờ giấy nào được gửi.</li>}
        </ol>
      </NeedsHttps>
    </LabFrame>
  );
}

const LABS: Record<LabId, () => ReactNode> = { capacity: Capacity, nines: Nines, jwt: Jwt, sql: Sql, hmac: Hmac };

export function Lab({ id }: { id: LabId }) {
  const Body = LABS[id];
  return <Body />;
}
