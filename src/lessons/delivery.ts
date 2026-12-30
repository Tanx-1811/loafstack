import type { Sim } from '../sim/engine.ts';
import type { NodeDef } from '../sim/types.ts';
import { dec, pct, readCount, readError, readRate, readShare, spread, zeroIsGood } from './common.ts';
import type { Lesson } from './types.ts';

const minutes = (simSeconds: number) => `${dec(simSeconds)} phút`;

interface Stage {
  id: string;
  shop: string;
  tech: string;
  time: number;
  catches: string;
  about: string;
}

const STAGES: Record<string, Stage> = {
  soat: {
    id: 'soat',
    shop: 'Soát chính tả',
    tech: 'Lint, kiểm tra kiểu',
    time: 0.4,
    catches: 'chinh-ta',
    about: 'Đọc tờ công thức xem có viết sai không. Nhanh nhất, bắt được lỗi vặt.',
  },
  nem: {
    id: 'nem',
    shop: 'Nếm từng thứ',
    tech: 'Unit test',
    time: 1.2,
    catches: 'vi',
    about: 'Nếm riêng nước sốt, riêng nhân. Bắt được phần sai ở từng món.',
  },
  ghep: {
    id: 'ghep',
    shop: 'Làm thử cả ổ',
    tech: 'Integration test',
    time: 3.2,
    catches: 'ghep',
    about: 'Làm nguyên một ổ rồi ăn thử. Chậm nhất, nhưng chỉ ở đây mới biết các thứ ghép lại có hợp không.',
  },
};

export const tastingLine: Lesson = {
  id: 'nem-thu',
  track: 'delivery',
  title: 'Nếm thử trước khi bán',
  topic: 'Pipeline CI, các tầng kiểm thử',
  minutes: 6,
  story: [
    'Tiệm lớn rồi, mỗi ngày mấy chục người đề xuất **sửa công thức**. Có tờ viết "2 kg muối" thay vì "2 g muối".',
    'Hồi trước ai sửa xong cứ đem ra quầy bán luôn. Khách ăn trúng mới biết là hỏng.',
    'Giờ mỗi tờ công thức phải đi qua một **dây chuyền kiểm tra**. Tờ nào sai bị chặn ở bàn nào thì trả về ngay bàn đó, kèm lý do. Tờ nào qua hết mới ra quầy.',
  ],
  question: 'Kiểm càng kỹ càng chậm. Làm sao để vừa kỹ vừa nhanh?',
  world: (p) => {
    const order = p.thu === 'nhanh' ? ['soat', 'nem', 'ghep'] : ['ghep', 'nem', 'soat'];
    const stages = order.filter((id) => p[id]).map((id) => STAGES[id]!);
    const path = [...stages.map((st) => st.id), 'quay'];
    return {
      sources: [
        {
          id: 'tho',
          x: -9,
          z: 0,
          shop: 'Người sửa công thức',
          tech: 'Lập trình viên (commit)',
          rate: Number(p.nhip),
          spawn: (s) => {
            const r = s.rng();
            const loi = r < 0.14 ? 'chinh-ta' : r < 0.32 ? 'vi' : r < 0.44 ? 'ghep' : '';
            return { to: path[0]!, look: 'recipe', kind: 'cong-thuc', data: { loi } };
          },
        },
      ],
      nodes: [
        ...stages.map((st, i): NodeDef => ({
          id: st.id,
          model: 'bench',
          x: -3.6 + i * 4,
          z: i % 2 ? -1.6 : 1.2,
          shop: st.shop,
          tech: st.tech,
          about: st.about,
          slots: Number(p.ban),
          service: (_e, s) => st.time * (0.85 + s.rng() * 0.3),
          queueCap: 80,
          cost: 2 * Number(p.ban),
          run: (e, s) => {
            if (e.data.loi === st.catches) {
              s.mark('chan');
              s.mark('phan-hoi', s.t - e.born);
              return { t: 'block', code: st.shop };
            }
            return { t: 'go', to: path[i + 1]! };
          },
        })),
        {
          id: 'quay',
          model: 'cart',
          x: 8.4,
          z: 0,
          shop: 'Quầy bán',
          tech: 'Môi trường thật (production)',
          about: 'Công thức tới đây là khách ăn. Tờ hỏng lọt tới đây thì sửa đã muộn.',
          slots: Infinity,
          service: 0.2,
          run: (e, s) => {
            s.mark(e.data.loi ? 'lot' : 'sach');
            s.mark('ra-quay', s.t - e.born);
            return { t: 'ok' };
          },
        },
      ],
      links: [['tho', path[0]!], ...path.slice(0, -1).map((id, i): [string, string] => [id, path[i + 1]!])],
    };
  },
  params: [
    {
      id: 'nhip',
      type: 'range',
      shop: 'Công thức mới',
      tech: 'Tần suất commit',
      min: 0.2,
      max: 1.5,
      step: 0.1,
      def: 0.8,
      format: (v) => `${dec(v)}/phút`,
    },
    { id: 'soat', type: 'toggle', shop: 'Bàn soát chính tả', tech: 'Lint', def: false },
    { id: 'nem', type: 'toggle', shop: 'Bàn nếm từng thứ', tech: 'Unit test', def: false },
    { id: 'ghep', type: 'toggle', shop: 'Bàn làm thử cả ổ', tech: 'Integration test', def: false },
    {
      id: 'ban',
      type: 'range',
      shop: 'Số người mỗi bàn',
      tech: 'Runner chạy song song',
      min: 1,
      max: 6,
      step: 1,
      def: 1,
    },
    {
      id: 'thu',
      type: 'choice',
      shop: 'Xếp bàn',
      tech: 'Thứ tự các bước',
      def: 'cham',
      options: [
        { v: 'cham', label: 'Bàn chậm trước' },
        { v: 'nhanh', label: 'Bàn nhanh trước' },
      ],
    },
  ],
  readouts: [
    readCount(
      'lot',
      'Công thức hỏng ra tới quầy',
      'Lỗi lọt ra production (30 phút)',
      (s) => s.recent('lot', 30),
      zeroIsGood,
    ),
    readCount('chan', 'Tờ bị chặn đúng', 'Build thất bại (30 phút)', (s) => s.recent('chan', 30)),
    {
      id: 'lead',
      shop: 'Từ lúc viết đến lúc bán',
      tech: 'Lead time',
      value: (s) => minutes(s.average('ra-quay', 20)),
      tone: (s) => (s.average('ra-quay', 20) < 12 ? 'ok' : 'warn'),
      spark: (s) => s.average('ra-quay', 20),
    },
    {
      id: 'feedback',
      shop: 'Viết sai thì bao lâu được báo',
      tech: 'Thời gian phản hồi',
      value: (s) => (s.recent('chan', 30) ? minutes(s.average('phan-hoi', 30)) : 'không ai báo'),
      spark: (s) => s.average('phan-hoi', 30),
    },
  ],
  missions: [
    {
      id: 'khong-lot',
      text: 'Trong 30 phút liền không tờ hỏng nào ra tới quầy, và vẫn có ít nhất 6 tờ được bán.',
      hint: 'Mỗi bàn chỉ bắt được một kiểu sai. Thiếu bàn nào là lọt kiểu đó.',
      check: (s) => s.t - s.changedAt > 34 && s.recent('lot', 30) === 0 && s.recent('sach', 30) >= 6,
      demo: [{ set: { soat: true, nem: true, ghep: true, ban: 4 }, say: 'Đủ ba bàn: mỗi kiểu sai có một chỗ chặn.' }],
    },
    {
      id: 'du-nhanh',
      text: 'Bật cả ba bàn mà từ lúc viết đến lúc bán vẫn dưới 11 phút, giữ 10 phút liền.',
      hint: 'Bàn làm thử cả ổ mất hơn 3 phút một tờ. Một người thì tờ sau phải chờ tờ trước.',
      hold: 10,
      check: (s) =>
        Boolean(s.p.soat && s.p.nem && s.p.ghep) &&
        s.t - s.changedAt > 15 &&
        s.recent('ra-quay', 10) > 0 &&
        s.average('ra-quay', 10) < 11,
      demo: [
        {
          set: { soat: true, nem: true, ghep: true, ban: 5, nhip: 0.8 },
          say: 'Năm người mỗi bàn, không ai phải chờ ai.',
        },
      ],
    },
    {
      id: 'bao-som',
      text: 'Báo cho người viết sai trong trung bình dưới 5 phút, vẫn đủ ba bàn, giữ 10 phút.',
      hint: 'Lỗi chính tả mà phải chờ làm xong cả ổ mới biết thì phí. Đổi thứ tự bàn.',
      hold: 10,
      check: (s) =>
        Boolean(s.p.soat && s.p.nem && s.p.ghep) &&
        s.t - s.changedAt > 12 &&
        s.recent('chan', 20) >= 3 &&
        s.average('phan-hoi', 20) < 5,
      demo: [
        {
          set: { soat: true, nem: true, ghep: true, ban: 5, thu: 'nhanh' },
          say: 'Bàn nhanh đứng trước: sai vặt bị trả về gần như ngay.',
        },
      ],
    },
  ],
  terms: [
    {
      shop: 'Dây chuyền kiểm tra',
      tech: 'CI pipeline',
      text: 'Continuous Integration: mỗi lần đẩy mã lên là tự động kiểm, không đợi ai nhớ.',
    },
    { shop: 'Nếm từng thứ', tech: 'Unit test', text: 'Kiểm từng phần nhỏ, nhanh, nên có nhiều.' },
    {
      shop: 'Làm thử cả ổ',
      tech: 'Integration test',
      text: 'Kiểm các phần ghép lại với nhau, chậm hơn nên có ít hơn.',
    },
    {
      shop: 'Tờ công thức qua hết các bàn',
      tech: 'Artifact',
      text: 'Bản đóng gói đã kiểm. Đem đúng bản này đi phát hành, đừng đóng gói lại.',
    },
    {
      shop: 'Ra quầy tự động',
      tech: 'CD',
      text: 'Continuous Delivery: lúc nào cũng sẵn sàng phát hành. Continuous Deployment: qua kiểm là tự ra luôn.',
    },
  ],
  tradeoffs: [
    'Nhiều bàn kiểm thì ít lỗi lọt, nhưng pipeline 40 phút sẽ khiến mọi người gom nhiều thay đổi vào một lần, và càng dễ hỏng.',
    'Thêm người mỗi bàn: nhanh hơn, tốn tiền máy hơn.',
    'Test chập chờn (lúc đậu lúc rớt) nguy hiểm hơn không có test, vì nó dạy mọi người bỏ qua chuông báo.',
  ],
  myth: {
    wrong: 'Có 100% test coverage là hết lỗi.',
    right:
      'Coverage chỉ nói dòng mã đã chạy qua, không nói kết quả có đúng không. Nếm đủ mọi thứ mà không biết vị đúng là gì thì cũng như không.',
  },
  code: {
    lang: 'yaml',
    title: 'Ba bàn kiểm trong GitHub Actions',
    text: `name: kiem-tra
on: [pull_request]
jobs:
  soat:
    runs-on: ubuntu-latest
    steps: [{ uses: actions/checkout@v4 }, { run: npm ci }, { run: npm run lint }]
  nem:
    needs: soat                       # bàn nhanh trước
    runs-on: ubuntu-latest
    strategy: { matrix: { phan: [1, 2, 3, 4] } }     # bốn người nếm song song
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npx vitest run --shard=\${{ matrix.phan }}/4`,
  },
  explain: {
    prompt: 'Vì sao cần nhiều bàn kiểm, và vì sao bàn nhanh nên đứng trước?',
    ideas: [
      {
        label: 'Mỗi bàn bắt một kiểu sai',
        any: ['moi ban', 'kieu sai', 'loai loi', 'khac nhau', 'tung loai'],
        nudge: 'Bàn nếm sốt có bắt được lỗi chính tả không?',
      },
      {
        label: 'Chặn trước khi tới khách',
        any: ['truoc khi', 'khach', 'khong ra quay', 'chan', 'lot'],
        nudge: 'Kiểm để bảo vệ ai?',
      },
      {
        label: 'Biết sai sớm thì sửa nhanh',
        any: ['som', 'nhanh truoc', 'do phi', 'biet lien', 'do mat cong', 'ngay'],
        nudge: 'Nếu sai chính tả thì nên biết sau 1 phút hay sau 10 phút?',
      },
    ],
    sample:
      'Mỗi bàn chỉ bắt được một kiểu sai, nên phải có đủ thì tờ hỏng mới không ra tới khách. Bàn nhanh đứng trước vì nếu chỉ sai chính tả thì người viết biết ngay sau một phút, khỏi phí công làm thử cả ổ bánh.',
  },
  quiz: [
    {
      q: 'Test "lúc đậu lúc rớt" dù mã không đổi. Nên làm gì?',
      options: [
        'Cứ chạy lại tới khi đậu',
        'Tách nó ra khỏi điều kiện chặn, sửa nguyên nhân rồi mới đưa về',
        'Xoá mọi test',
        'Tăng số runner',
      ],
      answer: 1,
      why: 'Để nguyên thì mọi người sẽ quen phớt lờ kết quả đỏ. Cách ly và sửa giữ được niềm tin vào pipeline.',
    },
    {
      q: 'Vì sao nên build một lần rồi đem cùng gói đó qua các môi trường?',
      options: [
        'Để tiết kiệm dung lượng',
        'Để thứ chạy thật đúng là thứ đã được kiểm',
        'Vì build hai lần sẽ bị phạt',
        'Để dễ đặt tên',
      ],
      answer: 1,
      why: 'Build lại có thể kéo về phiên bản thư viện khác. Khi đó bản chạy thật chưa từng được kiểm.',
    },
    {
      q: 'Số lượng từng loại test thường nên thế nào?',
      options: [
        'Nhiều test cả hệ thống, ít unit test',
        'Nhiều unit test, vừa phải integration test, ít test cả hệ thống',
        'Chỉ cần test cả hệ thống',
        'Bằng nhau',
      ],
      answer: 1,
      why: 'Hình kim tự tháp: càng lên cao càng chậm và dễ gãy, nên càng ít.',
    },
  ],
};

const FLEET = 6;
const BLUE = Array.from({ length: FLEET }, (_, i) => `xe${i + 1}`);
const GREEN = Array.from({ length: FLEET }, (_, i) => `moi${i + 1}`);

const versionOf = (s: Sim, id: string): string => s.mem.ver?.[id] ?? (id.startsWith('moi') ? 'v2' : 'v1');
const isOut = (s: Sim, id: string): boolean => (s.mem.out?.[id] ?? 0) > s.t;

function startRelease(s: Sim): void {
  if (s.mem.phase && s.mem.phase !== 'xong' && s.mem.phase !== 'da-lui') return;
  s.mem.ver = {};
  s.mem.out = {};
  s.mem.green = false;
  s.mem.live = 'blue';
  s.mem.phase = 'dang-doi';
  s.mem.startedAt = s.t;
  s.mem.nextAt = s.t;
  s.mem.index = 0;
  s.mem.canaryBad = 0;
  s.mem.hurt = 0;
  s.mem.refused = 0;
  s.mem.how = s.p.kieu;
  s.mem.buggy = Boolean(s.p.loi);
  s.mem.failed0 = s.totals.failed;
  if (s.mem.how === 'dong-cua') {
    for (const id of BLUE) s.mem.out[id] = s.t + 5;
    s.mem.nextAt = s.t + 5;
  }
  if (s.mem.how === 'xanh-duong') {
    s.mem.green = true;
    s.mem.nextAt = s.t + 4;
  }
  if (s.mem.how === 'chim') {
    s.mem.ver.xe1 = 'v2';
    s.mem.nextAt = s.t + 12;
  }
  s.rebuild();
}

function rollBack(s: Sim): void {
  if (!s.mem.phase || s.mem.phase === 'da-lui' || s.mem.phase === 'dang-lui') return;
  if (s.mem.how === 'xanh-duong' || s.mem.how === 'chim') {
    s.mem.live = 'blue';
    s.mem.ver = {};
    s.mem.phase = 'da-lui';
    s.mem.greenUntil = s.t + 3;
  } else {
    s.mem.phase = 'dang-lui';
    s.mem.nextAt = s.t;
    s.mem.index = 0;
    if (s.mem.how === 'dong-cua') {
      for (const id of BLUE) s.mem.out[id] = s.t + 5;
      s.mem.nextAt = s.t + 5;
    }
  }
  s.rebuild();
}

function driveRelease(s: Sim): void {
  if (s.mem.phase === 'da-lui' && s.mem.green && s.t > (s.mem.greenUntil ?? 0)) {
    s.mem.green = false;
    s.rebuild();
  }
  const forward = s.mem.phase === 'dang-doi';
  if (!forward && s.mem.phase !== 'dang-lui') return;
  if (s.t < s.mem.nextAt) return;
  const target = forward ? 'v2' : 'v1';
  const finish = () => {
    s.mem.phase = forward ? 'xong' : 'da-lui';
    s.rebuild();
  };
  switch (s.mem.how) {
    case 'dong-cua':
      for (const id of BLUE) s.mem.ver[id] = target;
      return finish();
    case 'xanh-duong':
      s.mem.live = 'green';
      return finish();
    default: {
      // Rolling, also used by a canary that looked healthy.
      if (s.mem.index >= FLEET) return finish();
      const id = BLUE[s.mem.index]!;
      s.mem.index++;
      s.mem.nextAt = s.t + 1.6;
      if (versionOf(s, id) !== target) {
        s.mem.out[id] = s.t + 1.4;
        s.mem.ver[id] = target;
      }
      s.rebuild();
    }
  }
}

export const newSauce: Lesson = {
  id: 'doi-nuoc-sot',
  track: 'delivery',
  title: 'Đổi nước sốt, không đóng cửa',
  topic: 'Rolling, blue-green, canary, rollback',
  minutes: 7,
  story: [
    'Nước sốt mới đã qua hết các bàn kiểm. Giờ phải thay cho cả sáu xe, trong khi khách vẫn đang đứng mua.',
    'Đóng cửa thay hết rồi mở lại: gọn, nhưng khách đứng ngoài. Thay từng xe một: êm, nhưng lỡ sốt có vấn đề thì đang thay tới xe thứ tư mới biết.',
    'Có người bày: **cho một xe bán sốt mới trước**, chỉ vài khách ăn thử. Ai nhăn mặt thì đổi lại ngay, còn năm xe kia chưa hề đụng tới.',
  ],
  question: 'Nếu bản mới có lỗi, bao nhiêu khách phải chịu trước khi bạn quay đầu?',
  world: (_p, mem) => {
    const ids = mem.green ? [...BLUE, ...GREEN] : BLUE;
    const now: number = mem.now ?? 0;
    return {
      sources: [{ id: 'ngo', x: -9, z: 0, shop: 'Đầu ngõ', tech: 'Người dùng', rate: 4, spawn: () => ({ to: 'dp' }) }],
      nodes: [
        {
          id: 'dp',
          model: 'balancer',
          x: -3.5,
          z: 0,
          shop: 'Người điều phối',
          tech: 'Cân bằng tải',
          about: 'Biết xe nào đang thay sốt để đừng chỉ khách sang.',
          slots: Infinity,
          service: 0.06,
          run: (_e, s) => {
            const team = s.mem.live === 'green' ? GREEN : BLUE;
            const open = team.filter((id) => !isOut(s, id));
            if (!open.length) {
              s.mem.refused = (s.mem.refused ?? 0) + 1;
              return { t: 'fail', code: '503' };
            }
            if (s.mem.phase === 'dang-doi' && s.mem.how === 'chim' && s.mem.index === 0) {
              const others = open.filter((id) => id !== 'xe1');
              return { t: 'go', to: s.chance(s.num('phan') / 100) ? 'xe1' : s.leastLoaded(others)! };
            }
            return { t: 'go', to: s.leastLoaded(open)! };
          },
        },
        ...ids.map((id): NodeDef => {
          const green = id.startsWith('moi');
          const i = Number(id.replace(/\D/g, '')) - 1;
          const ver = mem.ver?.[id] ?? (green ? 'v2' : 'v1');
          const out = (mem.out?.[id] ?? 0) > now;
          return {
            id,
            model: 'cart',
            x: green ? 7.6 : 3 + (i % 2) * 2.4,
            z: green ? spread(i, FLEET, 2.1) : spread(i, FLEET, 2.1),
            shop: `Xe ${green ? 'mới ' : ''}${i + 1}, sốt ${ver === 'v2' ? 'mới' : 'cũ'}`,
            tech: `${green ? 'Green' : 'Pod'} ${i + 1} (${ver})`,
            about: ver === 'v2' ? 'Đang bán nước sốt mới (v2).' : 'Đang bán nước sốt cũ (v1).',
            slots: 1,
            service: 0.6,
            queueCap: 8,
            cost: 3,
            tone: ver === 'v2' ? 'green' : 'blue',
            ghost: out || (green && mem.live !== 'green'),
            run: (_e, s) => {
              if (versionOf(s, id) === 'v2' && s.mem.buggy && s.chance(0.7)) {
                s.mem.hurt = (s.mem.hurt ?? 0) + 1;
                s.mem.canaryBad = (s.mem.canaryBad ?? 0) + 1;
                if (s.p['tu-lui'] && s.mem.phase !== 'da-lui' && s.mem.canaryBad >= 2) rollBack(s);
                return { t: 'fail', code: '500' };
              }
              return { t: 'ok' };
            },
          };
        }),
      ],
      links: [['ngo', 'dp'], ...ids.map((id): [string, string] => ['dp', id])],
      tick: (s) => {
        s.mem.now = s.t;
        driveRelease(s);
        const ghosts = [...s.nodes.values()].some(
          (n) => n.ghost && n.id.startsWith('xe') && (s.mem.out?.[n.id] ?? 0) <= s.t,
        );
        if (ghosts) s.rebuild();
      },
    };
  },
  params: [
    {
      id: 'kieu',
      type: 'choice',
      shop: 'Cách thay sốt',
      tech: 'Chiến lược phát hành',
      def: 'dong-cua',
      options: [
        { v: 'dong-cua', label: 'Đóng cửa thay hết' },
        { v: 'cuon', label: 'Lần lượt từng xe' },
        { v: 'xanh-duong', label: 'Dựng dàn xe mới' },
        { v: 'chim', label: 'Thử một xe trước' },
      ],
    },
    {
      id: 'phan',
      type: 'range',
      shop: 'Phần khách ăn thử',
      tech: 'Tỉ lệ canary',
      help: 'Chỉ dùng khi chọn "Thử một xe trước".',
      min: 5,
      max: 50,
      step: 5,
      def: 25,
      format: (v) => `${v}%`,
    },
    { id: 'loi', type: 'toggle', shop: 'Nước sốt mới bị hỏng', tech: 'Bản v2 có lỗi', def: false },
    { id: 'tu-lui', type: 'toggle', shop: 'Có 2 khách nhăn mặt là tự đổi lại', tech: 'Tự động rollback', def: false },
  ],
  actions: [
    { id: 'phat-hanh', label: 'Bắt đầu thay sốt', run: startRelease },
    { id: 'lui', label: 'Đổi lại sốt cũ', tone: 'danger', run: rollBack },
  ],
  readouts: [
    readError,
    readRate,
    readShare('v2', 'Xe bán sốt mới', 'Phần đã lên v2', (s) => {
      if (s.mem.live === 'green') return 1;
      return BLUE.filter((id) => versionOf(s, id) === 'v2').length / FLEET;
    }),
    readCount(
      'hurt',
      'Khách ăn phải sốt hỏng',
      'Người dùng gặp lỗi v2',
      (s) => s.mem.hurt ?? 0,
      (v) => (v === 0 ? 'ok' : v < 5 ? 'warn' : 'bad'),
    ),
    readCount('refused', 'Khách gặp cửa đóng', 'Lỗi 503 do ngừng máy', (s) => s.mem.refused ?? 0, zeroIsGood),
    {
      id: 'phase',
      shop: 'Tình trạng',
      tech: 'Trạng thái phát hành',
      value: (s) =>
        ({ 'dang-doi': 'đang thay', xong: 'đã thay xong', 'dang-lui': 'đang đổi lại', 'da-lui': 'đã đổi lại' })[
          s.mem.phase as string
        ] ?? 'chưa bắt đầu',
    },
  ],
  missions: [
    {
      id: 'dong-cua',
      text: 'Thử cách "Đóng cửa thay hết" và đếm được ít nhất 10 khách gặp cửa đóng.',
      hint: 'Chọn cách đó rồi bấm "Bắt đầu thay sốt".',
      check: (s) => s.mem.how === 'dong-cua' && (s.mem.refused ?? 0) >= 10,
      demo: [
        { set: { kieu: 'dong-cua', loi: false } },
        { act: 'phat-hanh', say: 'Năm giây đóng cửa, đủ để mất cả chục khách.' },
      ],
    },
    {
      id: 'khong-ai-biet',
      text: 'Đưa bản tốt lên cả sáu xe mà không khách nào gặp lỗi.',
      hint: 'Tắt "sốt mới bị hỏng", rồi chọn một cách không cần đóng cửa.',
      check: (s) =>
        s.mem.phase === 'xong' && !s.mem.buggy && s.totals.failed === s.mem.failed0 && s.t - s.mem.startedAt > 5,
      demo: [
        { set: { kieu: 'cuon', loi: false }, say: 'Từng xe một, xe nào đang thay thì không nhận khách.' },
        { act: 'phat-hanh' },
      ],
    },
    {
      id: 'chan-som',
      text: 'Phát hành bản hỏng, quay lại bản cũ, và không quá 4 khách bị ảnh hưởng.',
      hint: 'Cho ít người thử, và để máy tự quay đầu thay vì chờ bạn để ý.',
      check: (s) =>
        Boolean(s.mem.buggy) &&
        s.mem.phase === 'da-lui' &&
        s.mem.hurt >= 1 &&
        s.mem.hurt <= 4 &&
        s.t - s.mem.startedAt > 3,
      demo: [
        {
          set: { kieu: 'chim', phan: 10, loi: true, 'tu-lui': true },
          say: 'Một xe, 10% khách, hỏng hai lần là tự lùi.',
        },
        { act: 'phat-hanh' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Lần lượt từng xe',
      tech: 'Rolling update',
      text: 'Thay dần. Trong lúc thay, bản cũ và bản mới cùng chạy, nên phải hiểu được dữ liệu của nhau.',
    },
    {
      shop: 'Dựng dàn xe mới rồi chuyển khách',
      tech: 'Blue-green',
      text: 'Hai dàn song song, chuyển một phát. Quay đầu cũng một phát, nhưng tốn gấp đôi máy trong lúc đó.',
    },
    { shop: 'Thử một xe trước', tech: 'Canary', text: 'Cho một phần nhỏ khách dùng bản mới, đo rồi mới mở rộng.' },
    {
      shop: 'Đổi lại sốt cũ',
      tech: 'Rollback',
      text: 'Trở về bản trước. Phải tập trước, đừng để lần đầu làm là lúc đang cháy.',
    },
    {
      shop: 'Làm xong khách đang phục vụ rồi mới thay',
      tech: 'Connection draining',
      text: 'Thôi nhận khách mới, chờ khách cũ xong rồi mới tắt máy.',
    },
  ],
  tradeoffs: [
    'Rolling: không tốn thêm máy, nhưng quay đầu chậm.',
    'Blue-green: quay đầu tức thì, nhưng mọi khách chuyển cùng lúc nên lỗi là dính hết.',
    'Canary: ít người chịu nhất, nhưng cần đo tốt và cần đủ khách để con số có ý nghĩa.',
  ],
  myth: {
    wrong: 'Phát hành ít lần cho an toàn.',
    right:
      'Gom một tháng thay đổi vào một lần thì hỏng ở đâu cũng khó dò. Phát hành nhỏ và thường xuyên, mỗi lần chỉ có vài thứ để nghi ngờ.',
  },
  code: {
    lang: 'yaml',
    title: 'Rolling update không rớt khách trong Kubernetes',
    text: `spec:
  replicas: 6
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 1, maxSurge: 1 }
  template:
    spec:
      terminationGracePeriodSeconds: 30      # chờ khách đang phục vụ
      containers:
        - name: xe-banh-mi
          image: tiem/xe-banh-mi:2.0.0
          readinessProbe:                    # bày hàng xong mới nhận khách
            httpGet: { path: /san-sang, port: 8080 }`,
  },
  explain: {
    prompt: 'Giải thích vì sao nên cho một xe bán thử sốt mới trước khi thay cả sáu xe.',
    ideas: [
      {
        label: 'Nếu hỏng thì ít người bị',
        any: ['it nguoi', 'vai khach', 'it khach', 'mot xe', 'it bi'],
        nudge: 'Nếu sốt hỏng, bao nhiêu khách ăn phải?',
      },
      {
        label: 'Quay lại nhanh',
        any: ['doi lai', 'quay lai', 'lui', 'thay lai', 'nhanh'],
        nudge: 'Phát hiện hỏng rồi thì làm gì?',
      },
      {
        label: 'Phải để ý phản ứng của khách',
        any: ['de y', 'theo doi', 'quan sat', 'nhan mat', 'do', 'xem khach'],
        nudge: 'Làm sao biết sốt mới có ổn?',
      },
    ],
    sample:
      'Nếu sốt mới bị hỏng thì chỉ vài khách ở một xe ăn phải, năm xe kia vẫn bán sốt cũ. Nhưng phải để ý xem khách có nhăn mặt không, thấy không ổn thì đổi lại ngay. Ổn rồi mới thay dần mấy xe còn lại.',
  },
  quiz: [
    {
      q: 'Bản mới cần đổi tên một cột trong cơ sở dữ liệu, phát hành kiểu rolling. Làm sao cho an toàn?',
      options: [
        'Đổi tên cột rồi phát hành',
        'Thêm cột mới, ghi cả hai, chuyển đọc sang cột mới, sau cùng mới xoá cột cũ',
        'Phát hành trước, đổi tên cột sau',
        'Tắt hệ thống một đêm',
      ],
      answer: 1,
      why: 'Lúc rolling, hai bản cùng chạy trên một cơ sở dữ liệu. Mở rộng trước, thu hẹp sau (expand and contract) giúp bản nào cũng chạy được.',
    },
    {
      q: 'Trang có 40 khách mỗi ngày. Canary 1% có hợp lý không?',
      options: [
        'Có, vì 1% là chuẩn ngành',
        'Không, vì gần như không ai chạm vào bản mới nên chẳng đo được gì',
        'Có, vì an toàn nhất',
        'Không, vì canary chỉ dùng cho điện thoại',
      ],
      answer: 1,
      why: '1% của 40 là chưa tới một người. Ít khách thì dùng rolling kèm theo dõi kỹ, hoặc bật cho người trong nhà dùng trước.',
    },
    {
      q: 'Cờ tính năng (feature flag) khác gì phát hành?',
      options: [
        'Không khác gì',
        'Mã đã lên máy nhưng đang tắt, bật tắt lúc chạy mà không cần phát hành lại',
        'Chỉ để đổi màu giao diện',
        'Là tên khác của canary',
      ],
      answer: 1,
      why: 'Nó tách "đưa mã lên" khỏi "cho người dùng thấy", nên tắt một tính năng hỏng chỉ mất vài giây.',
    },
  ],
};

export const smokeAlarm: Lesson = {
  id: 'chuong-bao-khoi',
  track: 'delivery',
  title: 'Chuông báo khói',
  topic: 'Giám sát, ngưỡng cảnh báo, thời gian phát hiện',
  minutes: 5,
  story: [
    'Cô Tư không thể đứng canh sáu cái lò suốt ngày, nên cô gắn **chuông báo khói**.',
    'Chỉnh nhạy quá thì nướng ổ nào chuông cũng réo. Vài hôm sau không ai buồn ngẩng lên nữa, và đúng lúc cháy thật thì mọi người tưởng chuông lại báo bậy.',
    'Chỉnh lì quá thì chuông kêu lúc lò đã cháy đen. Mỗi giây chuông chưa kêu là thêm khách ăn phải bánh khét.',
  ],
  question: 'Chỉnh chuông sao cho cháy thật thì kêu ngay, còn khói nướng bánh thì im?',
  world: () => ({
    sources: [{ id: 'ngo', x: -9, z: 0, shop: 'Đầu ngõ', tech: 'Người dùng', rate: 7, spawn: () => ({ to: 'lo' }) }],
    nodes: [
      {
        id: 'lo',
        model: 'oven',
        x: 0.5,
        z: 0,
        shop: 'Dãy lò',
        tech: 'Dịch vụ',
        about: 'Bình thường khoảng 3% bánh bị lỗi. Lúc có sự cố, gần một nửa bị khét.',
        slots: 8,
        service: 0.5,
        queueCap: 20,
        cost: 10,
        run: (_e, s) => {
          const bad = s.chance(s.mem.fire ? 0.45 : 0.03);
          (s.mem.log ??= []).push({ t: s.t, bad });
          if (bad && s.mem.fire) s.mem.burnt = (s.mem.burnt ?? 0) + 1;
          return bad ? { t: 'fail', code: '500' } : { t: 'ok' };
        },
      },
      {
        id: 'chuong',
        model: 'bell',
        x: 5.5,
        z: -2.4,
        shop: 'Chuông báo khói',
        tech: 'Hệ thống cảnh báo',
        about: 'Nhìn tỉ lệ bánh lỗi trong khoảng thời gian vừa qua. Vượt ngưỡng thì réo và gọi người tới sửa.',
        slots: Infinity,
      },
    ],
    links: [
      ['ngo', 'lo'],
      ['lo', 'chuong'],
    ],
    tick: (s) => watch(s),
  }),
  params: [
    {
      id: 'nguong',
      type: 'range',
      shop: 'Réo khi bánh lỗi vượt',
      tech: 'Ngưỡng cảnh báo',
      min: 2,
      max: 60,
      step: 1,
      def: 55,
      format: (v) => `${v}%`,
    },
    {
      id: 'cua',
      type: 'range',
      shop: 'Tính trong khoảng',
      tech: 'Cửa sổ đo',
      min: 0.5,
      max: 12,
      step: 0.5,
      def: 10,
      format: (v) => `${dec(v)} giây`,
    },
  ],
  actions: [
    {
      id: 'chay',
      label: 'Gây cháy ngay',
      tone: 'danger',
      run: (s) => {
        if (!s.mem.fire) s.mem.nextFire = s.t;
      },
    },
  ],
  readouts: [
    {
      id: 'bad',
      shop: 'Bánh lỗi chuông đang thấy',
      tech: 'Tỉ lệ lỗi trong cửa sổ',
      value: (s) => pct(s.mem.seenRate ?? 0),
      tone: (s) => ((s.mem.seenRate ?? 0) * 100 > s.num('nguong') ? 'bad' : 'ok'),
      spark: (s) => s.mem.seenRate ?? 0,
    },
    {
      id: 'state',
      shop: 'Dãy lò',
      tech: 'Sự cố',
      value: (s) => (s.mem.fire ? 'đang cháy' : 'bình thường'),
      tone: (s) => (s.mem.fire ? 'bad' : 'ok'),
    },
    {
      id: 'mttd',
      shop: 'Lần cháy gần nhất, chuông kêu sau',
      tech: 'Thời gian phát hiện (MTTD)',
      value: (s) =>
        s.mem.lastDetect === undefined
          ? 'chưa có'
          : s.mem.lastDetect === Infinity
            ? 'không kêu'
            : `${dec(s.mem.lastDetect)} giây`,
      tone: (s) => (s.mem.lastDetect === undefined ? undefined : s.mem.lastDetect < 4 ? 'ok' : 'bad'),
    },
    readCount(
      'oan',
      'Chuông kêu oan',
      'Báo động giả (60 giây)',
      (s) => s.recent('oan', 60),
      (v) => (v === 0 ? 'ok' : v < 3 ? 'warn' : 'bad'),
    ),
    readCount('burnt', 'Bánh khét đã bán', 'Người dùng bị ảnh hưởng', (s) => s.mem.burnt ?? 0),
  ],
  missions: [
    {
      id: 'keu-oan',
      text: 'Chỉnh chuông nhạy tới mức kêu oan 3 lần.',
      hint: 'Ngưỡng thật thấp, khoảng đo thật ngắn.',
      check: (s) => s.recent('oan', 60) >= 3,
      demo: [{ set: { nguong: 4, cua: 1 }, say: 'Một ổ lỗi trong một giây cũng đủ làm chuông réo.' }],
    },
    {
      id: 'dung-luc',
      text: 'Hai lần cháy liên tiếp đều kêu trong vòng 4 giây, không kêu oan lần nào.',
      hint: 'Khoảng đo vài giây để san bớt nhiễu, ngưỡng nằm giữa 3% (bình thường) và 45% (đang cháy).',
      check: (s) => (s.mem.streak ?? 0) >= 2,
      demo: [{ set: { nguong: 20, cua: 3.5 }, say: 'Ngưỡng 20%, nhìn 3,5 giây gần nhất.' }],
    },
  ],
  terms: [
    { shop: 'Đồng hồ đo', tech: 'Metrics', text: 'Con số theo thời gian: lưu lượng, tỉ lệ lỗi, độ trễ, mức bận.' },
    { shop: 'Sổ ghi chép', tech: 'Logs', text: 'Từng chuyện đã xảy ra, để tra lại chi tiết.' },
    {
      shop: 'Đi theo một khách từ cửa tới lúc cầm bánh',
      tech: 'Traces',
      text: 'Hành trình của một yêu cầu qua nhiều dịch vụ, cho thấy chậm ở chặng nào.',
    },
    {
      shop: 'Hứa 99 trong 100 ổ sẽ ngon',
      tech: 'SLO',
      text: 'Mục tiêu chất lượng. Phần được phép sai gọi là error budget.',
    },
    {
      shop: 'Réo nhiều quá không ai nghe',
      tech: 'Alert fatigue',
      text: 'Báo động giả làm người trực chai lì, nguy hiểm hơn cả không có chuông.',
    },
  ],
  tradeoffs: [
    'Cửa sổ ngắn: phát hiện nhanh, dễ kêu oan vì mẫu ít.',
    'Cửa sổ dài: chắc chắn hơn, nhưng khách chịu lâu hơn.',
    'Báo theo điều khách cảm nhận (lỗi, chậm) tốt hơn báo theo ruột máy (CPU 80%). CPU cao mà khách vẫn ổn thì đừng đánh thức ai.',
  ],
  myth: {
    wrong: 'Càng nhiều cảnh báo càng an toàn.',
    right:
      'Mỗi cảnh báo phải có một việc để làm. Cái nào kêu mà ai cũng nhún vai thì bỏ đi hoặc đổi thành báo cáo hằng tuần.',
  },
  code: {
    lang: 'yaml',
    title: 'Cảnh báo theo tỉ lệ lỗi trong Prometheus',
    text: `- alert: BanhLoiNhieu
  expr: |
    sum(rate(http_requests_total{status=~"5.."}[5m]))
      / sum(rate(http_requests_total[5m])) > 0.05
  for: 2m                         # phải kéo dài 2 phút mới réo
  labels: { muc-do: goi-nguoi-truc }
  annotations:
    viec-can-lam: "Xem bản phát hành gần nhất, lùi lại nếu trùng giờ"`,
  },
  explain: {
    prompt: 'Vì sao không chỉnh chuông nhạy hết cỡ cho chắc ăn?',
    ideas: [
      {
        label: 'Kêu oan nhiều',
        any: ['keu oan', 'bao gia', 'keu bay', 'reo hoai', 'suot ngay', 'keu hoai'],
        nudge: 'Chuông quá nhạy thì chuyện gì xảy ra lúc bình thường?',
      },
      {
        label: 'Người ta sẽ phớt lờ',
        any: ['phot lo', 'khong ai nghe', 'chai', 'bo qua', 'khong de y', 'tuong'],
        nudge: 'Nghe chuông giả mãi thì con người phản ứng ra sao?',
      },
      {
        label: 'Cân bằng giữa nhanh và chắc',
        any: ['vua du', 'vua phai', 'can bang', 'vai giay', 'mot luc', 'chac', 'nguong', 'that su moi'],
        nudge: 'Vậy nên chỉnh thế nào?',
      },
    ],
    sample:
      'Nhạy quá thì nướng ổ nào chuông cũng réo, vài hôm là không ai thèm nghe nữa, tới lúc cháy thật cũng tưởng chuông kêu bậy. Nên để nó nhìn vài giây, thấy khói nhiều thật sự mới kêu.',
  },
  quiz: [
    {
      q: 'Cảnh báo nào đáng gọi người dậy lúc 3 giờ sáng?',
      options: [
        'CPU một máy lên 85% trong 1 phút',
        'Tỉ lệ thanh toán thất bại vượt 10% trong 5 phút',
        'Ổ cứng còn trống 40%',
        'Có phiên bản thư viện mới',
      ],
      answer: 1,
      why: 'Khách đang mất tiền hoặc không mua được, và cần xử lý ngay. Ba cái còn lại để sáng xem cũng được.',
    },
    {
      q: 'Trang có 5 yêu cầu mỗi phút. Cảnh báo "tỉ lệ lỗi trên 10% trong 1 phút" có vấn đề gì?',
      options: [
        'Không có vấn đề gì',
        'Chỉ một lỗi đã là 20%, nên sẽ kêu oan liên tục',
        'Không bao giờ kêu',
        'Quá tốn tiền',
      ],
      answer: 1,
      why: 'Mẫu quá nhỏ thì tỉ lệ nhảy lung tung. Cần cửa sổ dài hơn hoặc thêm điều kiện số yêu cầu tối thiểu.',
    },
    {
      q: 'Mục tiêu là 99,9% yêu cầu thành công. Tháng này còn dư gần hết phần được phép sai. Điều đó gợi ý gì?',
      options: [
        'Có thể mạnh dạn phát hành và thử nghiệm hơn',
        'Phải ngừng phát hành',
        'Nên hạ chất lượng xuống',
        'Đo sai',
      ],
      answer: 0,
      why: 'Error budget là thứ để dùng: còn nhiều thì đi nhanh, gần cạn thì chậm lại và lo ổn định.',
    },
  ],
};

function watch(s: Sim): void {
  s.mem.nextFire ??= 14;
  if (s.mem.judged !== s.changedAt) {
    s.mem.judged = s.changedAt;
    s.mem.streak = 0;
  }
  if (!s.mem.fire && s.t >= s.mem.nextFire) {
    s.mem.fire = true;
    s.mem.fireAt = s.t;
    s.mem.caught = false;
  }
  if (s.mem.fire) {
    const fixed = s.mem.caught && s.t - s.mem.caughtAt > 2.5;
    const burntOut = s.t - s.mem.fireAt > 14;
    if (fixed || burntOut) {
      if (!s.mem.caught) {
        s.mem.lastDetect = Infinity;
        s.mem.streak = 0;
      }
      s.mem.fire = false;
      s.mem.nextFire = s.t + 14 + s.rng() * 5;
      s.mem.log = [];
      s.mem.quietUntil = s.t + 1;
    }
  }
  const log: { t: number; bad: boolean }[] = (s.mem.log ??= []);
  const from = s.t - s.num('cua');
  while (log.length && log[0]!.t < s.t - 13) log.shift();
  const seen = log.filter((x) => x.t > from);
  s.mem.seenRate = seen.length ? seen.filter((x) => x.bad).length / seen.length : 0;
  const ringing = seen.length >= 3 && s.mem.seenRate * 100 > s.num('nguong') && s.t > (s.mem.quietUntil ?? 0);
  s.mem.ringing = ringing || (s.mem.fire && s.mem.caught);
  if (!ringing) return;
  if (s.mem.fire) {
    if (s.mem.caught) return;
    s.mem.caught = true;
    s.mem.caughtAt = s.t;
    s.mem.lastDetect = s.t - s.mem.fireAt;
    s.mem.streak = s.mem.lastDetect <= 4 ? (s.mem.streak ?? 0) + 1 : 0;
  } else {
    s.mark('oan');
    s.mem.streak = 0;
    s.mem.quietUntil = s.t + 3;
  }
}

export const DELIVERY: Lesson[] = [tastingLine, newSauce, smokeAlarm];
