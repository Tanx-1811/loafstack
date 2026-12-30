import { street } from '../lessons/street.ts';
import type { Session } from '../state/session.ts';
import { useSession } from './hooks.ts';
import { Missions } from './Missions.tsx';
import { PlayPanel } from './PlayPanel.tsx';
import { PlayStage } from './PlayStage.tsx';
import { Crumb } from './Practice.tsx';
import { usePlay } from './usePlay.ts';
import { Split } from './Split.tsx';

export function StreetPage({ query }: { query: URLSearchParams }) {
  const { session, toast } = usePlay(street, query);
  return (
    <Split stage={<PlayStage session={session} toast={toast} />}>
      <div className="lesson-head">
        <Crumb to="#/thuc-hanh">Thực hành</Crumb>
        <h1>Phố của bạn</h1>
        <p>Tự ghép mọi thứ đã học, từ 10 tới 100 triệu khách, với số tiền có hạn.</p>
      </div>
      <div className="panel-body">
        <Bottleneck session={session} />
        <Missions session={session} />
        <PlayPanel session={session} path="pho" />
      </div>
    </Split>
  );
}

/** Names the station that is holding everyone up. */
function Bottleneck({ session }: { session: Session }) {
  useSession(session);
  const s = session.sim;
  let worst: { name: string; util: number } | null = null;
  for (const n of s.world.nodes) {
    if (!Number.isFinite(n.slots ?? 1) || n.pull) continue;
    const util = s.util(n.id);
    if (!worst || util > worst.util) worst = { name: n.shop, util };
  }
  const tickets = s.queue('day');
  let text = 'Đang quan sát…';
  if (s.t > 5 && worst) {
    if (tickets > 25) text = `Dây phiếu đang dài ra (${tickets} phiếu): lò làm không kịp số đơn mới.`;
    else if (worst.util > 0.92) text = `Nút thắt lúc này: ${worst.name}, bận ${Math.round(worst.util * 100)}%.`;
    else if (session.snap.err > 0.02)
      text = 'Không ai quá bận mà khách vẫn bỏ về: xem lại xe đang sập hoặc hàng chờ quá dài.';
    else text = `Mọi thứ đang trôi. Bận nhất là ${worst.name}, ${Math.round(worst.util * 100)}%.`;
  }
  return <p className="bottleneck">{text}</p>;
}
