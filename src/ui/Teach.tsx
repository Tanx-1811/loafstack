import { Check, CircleDashed } from 'lucide-react';
import { useState } from 'react';
import type { Lesson, Question } from '../lessons/types.ts';
import { review, type Review } from '../lib/feynman.ts';
import { useProgress } from '../state/progress.ts';

export function Teach({ lesson }: { lesson: Lesson }) {
  return (
    <div className="teach">
      <Explain lesson={lesson} />
      <Quiz lesson={lesson} />
    </div>
  );
}

function Explain({ lesson }: { lesson: Lesson }) {
  const text = useProgress((s) => s.notes[lesson.id]) ?? '';
  const note = useProgress((s) => s.note);
  const [result, setResult] = useState<Review | null>(null);
  const [sample, setSample] = useState(false);
  return (
    <section>
      <label className="ask" htmlFor="giang-lai">
        {lesson.explain.prompt}
      </label>
      <textarea
        id="giang-lai"
        rows={6}
        value={text}
        placeholder="Viết như đang nói chuyện. Vài câu là đủ."
        onChange={(e) => {
          note(lesson.id, e.target.value);
          setResult(null);
        }}
      />
      <div className="lab-buttons">
        <button
          type="button"
          className="button button-main"
          disabled={!text.trim()}
          onClick={() => setResult(review(text, lesson))}
        >
          Soát bài giảng
        </button>
        <button type="button" className="link-button" aria-expanded={sample} onClick={() => setSample(!sample)}>
          {sample ? 'Giấu bài mẫu' : 'Xem một cách giảng'}
        </button>
      </div>
      <div aria-live="polite">{result && <Verdict result={result} />}</div>
      {sample && <blockquote>{lesson.explain.sample}</blockquote>}
    </section>
  );
}

const HEAD: Record<Review['verdict'], string> = {
  short: 'Hơi ngắn, viết thêm vài câu nữa nhé.',
  gaps: 'Còn ý chưa nhắc tới.',
  jargon: 'Đủ ý rồi. Thử thay vài từ chuyên môn bằng lời thường.',
  clear: 'Đủ ý và dễ hiểu. Đọc to lên một lần xem có trôi không.',
};

function Verdict({ result }: { result: Review }) {
  return (
    <div className="review">
      <p>
        <b>{HEAD[result.verdict]}</b>
      </p>
      <ul>
        {result.covered.map((c) => (
          <li key={c} className="ok">
            <Check size={16} strokeWidth={3} aria-label="Đã có" /> {c}
          </li>
        ))}
        {result.missing.map((m) => (
          <li key={m.label}>
            <CircleDashed size={16} aria-label="Còn thiếu" /> {m.nudge}
          </li>
        ))}
      </ul>
      {result.jargon.length > 0 && (
        <p>
          Một em nhỏ sẽ hỏi lại:{' '}
          {result.jargon
            .slice(0, 5)
            .map((j) => `"${j}"`)
            .join(', ')}{' '}
          nghĩa là gì?
        </p>
      )}
      {result.longest > 45 && <p>Có câu dài tới {result.longest} từ. Tách ra sẽ dễ nghe hơn.</p>}
      <p className="lab-note">
        Máy chỉ dò xem bài viết có nhắc tới các ý chính hay chưa. Nó không biết bạn giảng đúng hay sai, nên hãy so với
        bài mẫu.
      </p>
    </div>
  );
}

function Quiz({ lesson }: { lesson: Lesson }) {
  const answers = useProgress((s) => s.answers[lesson.id]) ?? [];
  const clear = useProgress((s) => s.clearAnswers);
  const right = lesson.quiz.filter((q, i) => answers[i] === q.answer).length;
  const all = lesson.quiz.every((_, i) => answers[i] !== null && answers[i] !== undefined);
  return (
    <section className="quiz">
      <h2>Ba câu hỏi ngoài đời</h2>
      {lesson.quiz.map((q, i) => (
        <Ask key={q.q} q={q} index={i} lesson={lesson.id} choice={answers[i] ?? null} />
      ))}
      {all && (
        <p className="quiz-end">
          Đúng {right}/{lesson.quiz.length}.{' '}
          <button type="button" className="link-button" onClick={() => clear(lesson.id)}>
            Làm lại
          </button>
        </p>
      )}
    </section>
  );
}

function Ask({ q, index, lesson, choice }: { q: Question; index: number; lesson: string; choice: number | null }) {
  const answer = useProgress((s) => s.answer);
  const answered = choice !== null;
  return (
    <fieldset className="ask-box">
      <legend>{q.q}</legend>
      {q.options.map((o, i) => {
        const mark = !answered ? '' : i === q.answer ? ' is-right' : i === choice ? ' is-wrong' : '';
        return (
          <label key={o} className={`option${mark}`}>
            <input
              type="radio"
              name={`${lesson}-${index}`}
              checked={choice === i}
              disabled={answered}
              onChange={() => answer(lesson, index, i)}
            />
            <span>{o}</span>
          </label>
        );
      })}
      {answered && (
        <div className="why" role="status">
          <b>{choice === q.answer ? 'Đúng.' : 'Chưa đúng.'}</b> {q.why}{' '}
          {choice !== q.answer && (
            <button type="button" className="link-button" onClick={() => answer(lesson, index, null)}>
              Chọn lại
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}
