import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { LESSONS, TRACKS } from '../lessons/index.ts';
import { street } from '../lessons/street.ts';
import { lessonStatus, useProgress } from '../state/progress.ts';

export function Notebook() {
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const wipe = useProgress((s) => s.wipe);
  const [sure, setSure] = useState(false);
  const saved = { missions, answers, notes };
  const written = LESSONS.filter((l) => notes[l.id]?.trim());
  const done = LESSONS.filter((l) => lessonStatus(l, saved).status === 'done').length;
  const levels = missions[street.id]?.length ?? 0;
  const empty = written.length === 0 && done === 0 && levels === 0 && Object.keys(missions).length === 0;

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
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'so-tay-loafstack.md';
    a.click();
    URL.revokeObjectURL(url);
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
      </ul>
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
