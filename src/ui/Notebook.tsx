import { Download, HardDriveDownload, HardDriveUpload, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { LESSONS, TRACKS } from '../lessons/index.ts';
import { street } from '../lessons/street.ts';
import { STAMPS } from '../review/stamps.ts';
import { backupText, lessonStatus, longestStreak, readBackup, useProgress } from '../state/progress.ts';
import { Meter, Page, Ring, Week } from './bits.tsx';
import { saveFile } from './clipboard.ts';

export function Notebook() {
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const wipe = useProgress((s) => s.wipe);
  const all = useProgress();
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
    <Page title="Sổ tay của bạn" lead="Bạn đã đi tới đâu, và những gì bạn tự giảng lại. Chỉ lưu trên máy này.">
      <div className="columns">
        <section className="sheet">
          <h2>Đã học tới đâu</h2>
          <dl className="ways">
            {TRACKS.map((t) => {
              const list = LESSONS.filter((l) => l.track === t.id);
              const n = list.filter((l) => lessonStatus(l, saved).status === 'done').length;
              return <Way key={t.id} name={t.title} have={n} all={list.length} unit="bài" />;
            })}
            <Way name="Phố của bạn" have={levels} all={street.missions.length} unit="mốc" />
          </dl>
        </section>
        <section className="sheet">
          <h2>Bảy ngày qua</h2>
          <Week />
          <dl className="facts">
            <div>
              <dt>Chuỗi dài nhất</dt>
              <dd>{longestStreak(all.days)} ngày</dd>
            </div>
            <div>
              <dt>Tổng số ngày có học</dt>
              <dd>{new Set(all.days).size} ngày</dd>
            </div>
          </dl>
        </section>
      </div>
      <section className="sheet">
        <h2>
          Dấu mộc{' '}
          <span className="quiet">
            {STAMPS.filter((st) => st.at(all)[0] >= st.at(all)[1]).length}/{STAMPS.length}
          </span>
        </h2>
        <ul className="stamps">
          {STAMPS.map((st) => {
            const [have, need] = st.at(all);
            const got = have >= need;
            return (
              <li key={st.id} className={got ? 'is-got' : ''}>
                <Ring size={34} progress={have / need} label={got ? 'đã có' : `${have} trên ${need}`} />
                <div>
                  <b>{st.name}</b>
                  <p>
                    {st.how}
                    {!got && need > 1 && ` (${have}/${need})`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="sheet">
        <h2>Bài giảng của bạn</h2>
        {written.length === 0 ? (
          <p>
            Chưa có bài giảng nào. Vào một bài, mở bước "Giảng lại" và viết vài câu, nó sẽ hiện ở đây.{' '}
            <a href="#/bai/mot-xe">Mở bài đầu tiên</a>
          </p>
        ) : (
          <div className="notes">
            {written.map((l) => (
              <article key={l.id}>
                <h3>
                  <a href={`#/bai/${l.id}`}>{l.title}</a>
                </h3>
                <p className="note-ask">{l.explain.prompt}</p>
                <p className="note-text">{notes[l.id]}</p>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="sheet">
        <h2>Mang sang máy khác</h2>
        <p className="quiet">
          Tiến độ chỉ nằm trên máy này. Lưu ra một tệp để cất, hoặc để mở tiếp ở máy khác, bộ màu bạn chọn cũng đi cùng.
          Nạp tệp sẽ thay toàn bộ tiến độ đang có.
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
      </section>
    </Page>
  );
}

function Way({ name, have, all, unit }: { name: string; have: number; all: number; unit: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        <Meter have={have} all={all} label={`${have}/${all} ${unit}`} />
      </dd>
    </div>
  );
}
