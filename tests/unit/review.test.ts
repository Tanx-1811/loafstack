import { describe, expect, it } from 'vitest';
import { GLOSSARY, lessonById } from '../../src/lessons/index.ts';
import { createRng } from '../../src/sim/rng.ts';
import { cardId, dayNumber, deckOf, gradeCard, INTERVALS, type Card } from '../../src/review/cards.ts';
import { buildExam } from '../../src/review/exam.ts';
import { INTERVIEWS } from '../../src/review/interviews.ts';
import { STAMPS } from '../../src/review/stamps.ts';
import { backupText, readBackup, streakOf, useProgress } from '../../src/state/progress.ts';
import { find } from '../../src/ui/Palette.tsx';
import { ticks } from '../../src/ui/LineChart.tsx';
import { briefById } from '../../src/workshop/briefs.ts';

describe('thẻ nhớ', () => {
  it('nhớ rõ thì thưa dần, quên thì quay lại ngay', () => {
    let c: Card | undefined;
    const gaps: number[] = [];
    let day = 100;
    for (let i = 0; i < 7; i++) {
      c = gradeCard(c, 'good', day);
      gaps.push(c.due - day);
      day = c.due;
    }
    expect(gaps).toEqual([1, 3, 7, 16, 35, 35, 35]);
    expect(gradeCard(c, 'again', day)).toEqual({ box: 0, due: day });
    expect(gradeCard({ box: 3, due: 0 }, 'hard', 10)).toEqual({ box: 3, due: 10 + INTERVALS[3]! });
  });

  it('thẻ tới hạn đi trước, thẻ mới có giới hạn, không thẻ nào trùng mã', () => {
    expect(new Set(GLOSSARY.map(cardId)).size).toBe(GLOSSARY.length);
    const [a, b, c] = GLOSSARY.map(cardId) as [string, string, string];
    const deck = deckOf({ [a]: { box: 1, due: 5 }, [b]: { box: 1, due: 3 }, [c]: { box: 1, due: 9 } }, 5, GLOSSARY, 4);
    expect(deck.due.map(cardId)).toEqual([b, a]);
    expect(deck.fresh).toHaveLength(4);
    expect(deck.fresh.map(cardId)).not.toContain(c);
  });

  it('ngày tính theo giờ máy, đổi lúc nửa đêm', () => {
    expect(dayNumber(new Date(2026, 11, 31, 0, 1)) - dayNumber(new Date(2026, 11, 30, 23, 59))).toBe(1);
  });
});

describe('chuỗi ngày', () => {
  it('hôm nay chưa học thì chuỗi chưa đứt', () => {
    expect(streakOf([7, 8, 9], 9)).toBe(3);
    expect(streakOf([7, 8, 9], 10)).toBe(3);
    expect(streakOf([7, 8, 9], 11)).toBe(0);
    expect(streakOf([], 11)).toBe(0);
  });
});

describe('bài thi', () => {
  it('đúng số câu, không lặp, chia đều các bài, đáp án vẫn còn đó', () => {
    const exam = buildExam('all', 20, createRng(3));
    expect(exam).toHaveLength(20);
    expect(new Set(exam.map((x) => x.q.q)).size).toBe(20);
    expect(new Set(exam.map((x) => x.lesson.id)).size).toBe(20);
    for (const x of exam) expect([...x.order].sort()).toEqual(x.q.options.map((_, i) => i));
  });
  it('lọc theo phần và không quá số câu đang có', () => {
    const exam = buildExam('security', 500, createRng(3));
    expect(exam.every((x) => x.lesson.track === 'security')).toBe(true);
    expect(exam.length).toBeGreaterThanOrEqual(18);
  });
});

it('đề phỏng vấn trỏ tới bài và đề có thật', () => {
  for (const x of INTERVIEWS) {
    for (const id of x.lessons) expect(lessonById(id), id).toBeDefined();
    if (x.brief) expect(briefById(x.brief)).toBeDefined();
  }
});

describe('sao lưu', () => {
  it('lưu ra rồi nạp lại y nguyên', () => {
    const p = useProgress.getState();
    p.addMission('mot-xe', 'x');
    p.note('mot-xe', 'ghi chép');
    p.gradeCard('a:b', 'good');
    p.saveDesign({ name: 'Bản 1', code: '0_0_0_0', params: { khach: 3 } });
    p.finishNight('cong-thuc-moi', { seconds: 30, lost: 2, extra: 0, stars: 3 });
    p.finishExam(9, 10);
    const text = backupText(useProgress.getState());
    const saved = readBackup(text)!;
    useProgress.getState().wipe();
    expect(useProgress.getState().missions).toEqual({});
    useProgress.getState().restore(saved);
    expect(backupText(useProgress.getState())).toBe(text);
  });

  it('kết quả ca trực chỉ thay khi tốt hơn', () => {
    const p = useProgress.getState();
    p.finishNight('may-ban', { seconds: 50, lost: 9, extra: 1, stars: 2 });
    p.finishNight('may-ban', { seconds: 20, lost: 9, extra: 3, stars: 1 });
    expect(useProgress.getState().nights['may-ban']!.stars).toBe(2);
    p.finishNight('may-ban', { seconds: 40, lost: 5, extra: 0, stars: 3 });
    expect(useProgress.getState().nights['may-ban']!.stars).toBe(3);
  });

  it('tệp lạ thì từ chối, phần hỏng bên trong thì bỏ qua', () => {
    for (const text of ['', '{}', '[]', 'null', '{"format":"khac","data":{}}']) expect(readBackup(text)).toBeNull();
    const odd = readBackup(
      JSON.stringify({
        format: 'loafstack-backup',
        data: {
          missions: { a: ['x'], b: 'hỏng' },
          days: [3, 'x', 1],
          cards: { c: { box: 1 } },
          designs: [{ id: 1 }],
          notes: 5,
        },
      }),
    )!;
    expect(odd).toMatchObject({ missions: { a: ['x'] }, days: [1, 3], cards: {}, designs: [], notes: {} });
    expect(() => STAMPS.map((st) => st.at(odd))).not.toThrow();
  });
});

describe('tìm nhanh', () => {
  it('không dấu vẫn ra, khớp đầu tiêu đề đứng trước', () => {
    expect(find('muc luc')[0]!.title).toBe('Mục lục cuốn sổ');
    expect(find('jwt').some((x) => x.kind === 'Thuật ngữ')).toBe(true);
    expect(find('zzzz')).toEqual([]);
  });
});

it('vạch chia trục là số tròn và trùm hết dữ liệu', () => {
  for (const max of [0.03, 0.7, 1, 4.2, 13, 260]) {
    const t = ticks(max);
    expect(t[0]).toBe(0);
    expect(t.at(-1)!).toBeGreaterThanOrEqual(max);
    expect(t.length).toBeLessThanOrEqual(7);
  }
});
