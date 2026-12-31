import { Check, Copy, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import libraries from '../lib/libraries.json';
import { isApp } from '../lib/native.ts';
import { RELEASES, reportUrl, SOURCE, VERSION } from '../lib/project.ts';
import { Page } from './bits.tsx';
import { copyText } from './clipboard.ts';

export function About() {
  return (
    <Page title="Giới thiệu" lead="Loafstack miễn phí và mở mã nguồn, để ai muốn học cũng học được.">
      <div className="columns">
        <section className="sheet">
          <h2>Miễn phí, mã nguồn mở</h2>
          <p>
            Bạn được dùng, sao chép, sửa và chia sẻ lại Loafstack, kể cả cho lớp học hay công ty, theo giấy phép MIT.
            Không có bản trả phí, không bài nào bị khoá.
          </p>
          <p>Thấy chỗ sai trong bài học, hay có ý hay hơn? Cứ nhắn. Báo lỗi cần một tài khoản GitHub.</p>
          <div className="lab-buttons">
            <Outside to={SOURCE}>Mã nguồn</Outside>
            <Outside to={reportUrl()}>Báo lỗi, góp ý</Outside>
          </div>
        </section>
        <section className="sheet">
          <h2>Bản đang dùng</h2>
          <p>
            Loafstack {VERSION}, {isApp() ? 'app cài trên máy' : 'chạy trong trình duyệt'}.
          </p>
          {isApp() && <p>App không ra mạng nên không tự báo khi có bản mới. Thỉnh thoảng ghé trang tải về để xem.</p>}
          <div className="lab-buttons">
            <Outside to={RELEASES}>Trang tải về</Outside>
          </div>
        </section>
      </div>
      <section className="sheet">
        <h2>Dữ liệu của bạn</h2>
        <p>
          Không tài khoản, không quảng cáo, không theo dõi. Tiến độ và ghi chép chỉ nằm trên máy này, Loafstack không
          gửi đi đâu. Muốn cất giữ hay mang sang máy khác thì <a href="#/so-tay">lưu ra tệp trong Sổ tay</a>.
        </p>
      </section>
      <Libraries />
    </Page>
  );
}

function Libraries() {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLPreElement>(null);
  useEffect(() => box.current?.focus(), [text]);
  const load = () =>
    fetch('./giay-phep.txt')
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.statusText))))
      .then(setText, () => setFailed(true));
  return (
    <section className="sheet">
      <h2>Phông chữ và thư viện</h2>
      <p>
        Loafstack đứng trên công sức của nhiều người khác. Trang dùng {libraries.web.length} gói dưới đây, vỏ app dùng
        thêm {libraries.app.length} thư viện Rust.
      </p>
      <ul className="libraries">
        {libraries.web.map((l) => (
          <li key={l.name}>
            <b>{l.name.replace(/^@fontsource(-variable)?\//, 'phông ')}</b> <span>{l.licence}</span>
          </li>
        ))}
      </ul>
      {text === null ? (
        <button type="button" className="button" onClick={() => void load()}>
          Xem toàn văn giấy phép
        </button>
      ) : (
        <pre ref={box} className="licences" tabIndex={0} role="region" aria-label="Toàn văn giấy phép">
          {text}
        </pre>
      )}
      <p role="status" className="quiet">
        {failed && 'Chưa mở được tệp giấy phép. Thử lại, hoặc xem tệp public/giay-phep.txt trong mã nguồn.'}
      </p>
    </section>
  );
}

/** The app never leaves its own page, so there it hands over the address instead. */
function Outside({ to, children }: { to: string; children: string }) {
  const [copied, setCopied] = useState(false);
  if (!isApp())
    return (
      <a className="button" href={to} target="_blank" rel="noreferrer">
        {children} <ExternalLink size={16} aria-hidden />
      </a>
    );
  return (
    <button type="button" className="button" onClick={() => void copyText(to).then(setCopied)}>
      {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {copied ? 'Đã chép, dán vào trình duyệt' : `${children}: chép địa chỉ`}
    </button>
  );
}
