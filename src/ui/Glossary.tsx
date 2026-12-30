import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GLOSSARY, TRACKS } from '../lessons/index.ts';
import type { TrackId } from '../lessons/types.ts';
import { plain } from '../lib/text.ts';
import { Page } from './bits.tsx';
import { ReviewNav } from './ReviewPage.tsx';

export function Glossary() {
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState<TrackId | 'all'>('all');
  const list = useMemo(() => {
    const words = plain(query).split(' ').filter(Boolean);
    return GLOSSARY.filter((g) => {
      if (track !== 'all' && g.lesson.track !== track) return false;
      const text = plain(`${g.tech} ${g.shop} ${g.text}`);
      return words.every((w) => text.includes(w));
    });
  }, [query, track]);
  return (
    <Page
      title="Từ điển"
      lead={`${GLOSSARY.length} thuật ngữ, mỗi từ đều có hình ảnh tương ứng ở tiệm bánh mì.`}
      nav={<ReviewNav at="#/tu-dien" />}
    >
      <div className="filters">
        <label className="search">
          <Search size={18} aria-hidden />
          <input
            type="search"
            value={query}
            placeholder="Tìm: cache, hàng đợi, 429…"
            aria-label="Tìm thuật ngữ"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="segments" role="radiogroup" aria-label="Lọc theo lộ trình">
          {[{ id: 'all' as const, title: 'Tất cả' }, ...TRACKS].map((t) => (
            <label key={t.id} className={track === t.id ? 'on' : ''}>
              <input type="radio" name="track" checked={track === t.id} onChange={() => setTrack(t.id)} />
              {t.title}
            </label>
          ))}
        </div>
      </div>
      <p className="visually-hidden" role="status">
        {list.length} kết quả
      </p>
      {list.length === 0 ? (
        <p className="sheet empty">
          Chưa có từ nào khớp với "{query}". Thử gõ ngắn hơn, có dấu hay không dấu đều được.
        </p>
      ) : (
        <dl className="sheet terms terms-wide">
          {list.map((g) => (
            <div key={`${g.lesson.id}-${g.tech}`}>
              <dt>
                <b>{g.tech}</b> <span>{g.shop}</span>
              </dt>
              <dd>
                {g.text} <a href={`#/bai/${g.lesson.id}`}>Bài: {g.lesson.title}</a>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Page>
  );
}
