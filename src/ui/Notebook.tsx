import { Check, Download, HardDriveDownload, HardDriveUpload, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { LESSONS, TRACKS } from '../lessons/index.ts';
import { street } from '../lessons/street.ts';
import { STAMPS } from '../review/stamps.ts';
import { backupText, lessonStatus, readBackup, streakOf, useProgress } from '../state/progress.ts';
import { saveFile } from './clipboard.ts';

export function Notebook() {
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const wipe = useProgress((s) => s.wipe);
  const all = useProgress();
  const streak = streakOf(all.days);
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [sure, setSure] = useState(false);
  const saved = { missions, answers, notes };
  const written = LESSONS.filter((l) => notes[l.id]?.trim());
  const done = LESSONS.filter((l) => lessonStatus(l, saved).status === 'done').length;
  const levels = missions[street.id]?.length ?? 0;
  const empty = all.days.length === 0 && written.length === 0 && done === 0 && Object.keys(missions).length === 0;

  const load = async (f: File | undefined) => {
    if (!f) return;
    const saved = readBackup(await f.text());
    if (saved) all.restore(saved);
    setMessage(saved ? 'Đã nạp lại tiến độ từ tệp.' : 'Tệp này không phải bản sao lưu của Loafstack.');
  };

  const download = () => {
    const text = [
      '# Sổ tay Loafstack',
      '',
      ...written.flatMap((l) => [
        `## ${l.title} (${l.topic})`,
        '',
        `> ${l.explain.prompt}`,
        '',
        notes[l.id]!.trim(),
        '',
      ]),
    ].join('\n');
    saveFile('so-tay-loafstack.md', text, 'text/markdown');
  };

  return (
    <div className="page">
      <h1>Sổ tay của bạn</h1>
      <p className="lead">Những gì bạn tự giảng lại, gom về một chỗ. Chỉ lưu trên trình duyệt này.</p>
      <ul className="tally">
        {TRACKS.map((t) => {
          const list = LESSONS.filter((l) => l.track === t.id);
          const n = list.filter((l) => lessonStatus(l, saved).status === 'done').length;
          return (
            <li key={t.id}>
              <b>
                {n}/{list.length}
              </b>{' '}
              {t.title}
            </li>
          );
        })}
        <li>
          <b>
            {levels}/{street.missions.length}
          </b>{' '}
          mốc trên phố
        </li>
        <li>
          <b>{streak}</b> ngày liền
        </li>
      </ul>
      <h2 className="part">Dấu mộc</h2>
      <ul className="stamps">
        {STAMPS.map((st) => {
          const [have, need] = st.at(all);
          const got = have >= need;
          return (
            <li key={st.id} className={got ? 'is-got' : ''}>
              <b>
                {got && <Check size={16} strokeWidth={3} aria-label="đã có" />} {st.name}
              </b>
              <span>{st.how}</span>
              {!got && need > 1 && (
                <span className="quiet">
                  {have}/{need}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <h2 className="part">Bài giảng của bạn</h2>
      {written.length === 0 ? (
        <p className="empty">
          Chưa có bài giảng nào. Vào một bài, mở bước "Giảng lại" và viết vài câu, nó sẽ hiện ở đây.{' '}
          <a href="#/bai/mot-xe">Mở bài đầu tiên</a>
        </p>
      ) : (
        <div className="notes">
          {written.map((l) => (
            <article key={l.id}>
              <h2>
                <a href={`#/bai/${l.id}`}>{l.title}</a>
              </h2>
              <p className="note-ask">{l.explain.prompt}</p>
              <p className="note-text">{notes[l.id]}</p>
            </article>
          ))}
        </div>
      )}
      <h2 className="part">Mang sang máy khác</h2>
      <p className="quiet">
        Tiến độ chỉ nằm trên máy này. Lưu ra một tệp để cất, hoặc để mở tiếp ở máy khác. Nạp tệp sẽ thay toàn bộ tiến độ
        đang có.
      </p>
      <div className="lab-buttons">
        <button
          type="button"
          className="button"
          disabled={empty}
          onClick={() => saveFile('tien-do-loafstack.json', backupText(all), 'application/json')}
        >
          <HardDriveDownload size={17} aria-hidden /> Lưu tiến độ ra tệp
        </button>
        <button type="button" className="button" onClick={() => file.current?.click()}>
          <HardDriveUpload size={17} aria-hidden /> Nạp từ tệp
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          aria-label="Chọn tệp tiến độ"
          tabIndex={-1}
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <p role="status" className="quiet">
        {message}
      </p>
      {!empty && (
        <div className="lab-buttons">
          <button type="button" className="button" disabled={!written.length} onClick={download}>
            <Download size={17} aria-hidden /> Tải sổ tay (.md)
          </button>
          {sure ? (
            <>
              <button
                type="button"
                className="button button-danger"
                onClick={() => {
                  wipe();
                  setSure(false);
                }}
              >
                Xoá hết, không lấy lại được
              </button>
              <button type="button" className="button" onClick={() => setSure(false)}>
                Thôi
              </button>
            </>
          ) : (
            <button type="button" className="button" onClick={() => setSure(true)}>
              <Trash2 size={17} aria-hidden /> Xoá tiến độ và ghi chép
            </button>
          )}
        </div>
      )}
    </div>
  );
}
