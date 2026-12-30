import { street } from '../lessons/street.ts';
import { NIGHTS } from '../oncall/nights.ts';
import { useProgress } from '../state/progress.ts';
import { BRIEFS } from '../workshop/briefs.ts';
import { Meter, Page } from './bits.tsx';
import { useDark } from './hooks.ts';

export function PracticePage() {
  return (
    <Page title="Thực hành" lead="Ba chỗ để đem bài học ra dùng, từ dễ tới khó.">
      <PracticeCards level={2} />
    </Page>
  );
}

export function PracticeCards({ level }: { level: 2 | 3 }) {
  const missions = useProgress((s) => s.missions);
  const nights = useProgress((s) => s.nights);
  const dark = useDark();
  const cards = [
    {
      to: '#/pho',
      img: dark ? 'cards/pho-toi.webp' : 'cards/pho.webp',
      title: 'Phố của bạn',
      text: 'Bật tắt từng món có sẵn, nuôi con phố từ 10 lên 100 triệu khách với số tiền có hạn.',
      have: missions[street.id]?.length ?? 0,
      all: street.missions.length,
      unit: 'mốc',
    },
    {
      to: '#/xuong',
      img: dark ? 'cards/xuong-toi.webp' : 'cards/xuong.webp',
      title: 'Xưởng',
      text: 'Tự đặt từng món, tự nối đường. Thử tải tới khi gãy, phá từng chỗ, giải đề có chấm điểm.',
      have: missions.xuong?.length ?? 0,
      all: BRIEFS.length,
      unit: 'đề',
    },
    {
      to: '#/ca-truc',
      img: 'cards/ca-truc.webp',
      title: 'Ca trực đêm',
      text: 'Sự cố lúc nửa đêm. Bạn chỉ nghe khách kêu gì, còn nguyên nhân phải tự tìm.',
      have: Object.keys(nights).length,
      all: NIGHTS.length,
      unit: 'đêm',
    },
  ];
  const Heading = `h${level}` as const;
  return (
    <ul className="practice">
      {cards.map((c) => (
        <li key={c.to}>
          <img src={c.img} alt="" width={640} height={400} loading="lazy" />
          <div>
            <Heading>
              <a href={c.to}>{c.title}</a>
            </Heading>
            <p>{c.text}</p>
            <Meter have={c.have} all={c.all} label={`${c.have}/${c.all} ${c.unit}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}
