import { useId, useRef, useState } from 'react';
import { useWidth } from './hooks.ts';

export interface Series {
  id: string;
  name: string;
  /** The one being looked at wears the accent, anything to compare with stays grey. */
  tone: 'main' | 'ghost';
  points: { x: number; y: number }[];
}

interface Props {
  title: string;
  series: Series[];
  x: { format: (v: number) => string; label: string; min?: number; max?: number };
  y: { format: (v: number) => string; max?: number };
  height?: number;
  /** A level that matters, e.g. the error budget. */
  limit?: { y: number; label: string };
}

const PAD = { top: 10, right: 12, bottom: 24, left: 46 };

/** Round numbers for the axis, at most `count` of them above zero. */
export function ticks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * base).find((m) => m >= raw - 1e-9)!;
  const out: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Number(v.toPrecision(6)));
  return out;
}

export function LineChart({ title, series, x, y, height = 170, limit }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box, 360);
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const all = series.flatMap((s) => s.points);
  const xs = [...new Set(all.map((p) => p.x))].sort((a, b) => a - b);
  const minX = x.min ?? xs[0] ?? 0;
  const maxX = x.max ?? xs.at(-1) ?? 1;
  const levels = ticks(y.max ?? Math.max(...all.map((p) => p.y), limit?.y ?? 0, 0.0001));
  const top = levels.at(-1)!;
  const w = Math.max(80, width - PAD.left - PAD.right);
  const h = height - PAD.top - PAD.bottom;
  const px = (v: number) => PAD.left + ((v - minX) / (maxX - minX || 1)) * w;
  const py = (v: number) => PAD.top + h - (Math.min(v, top) / top) * h;
  const marksX =
    xs.length <= 12 ? xs.filter((_, i) => i % Math.ceil(xs.length / 6) === 0) : [minX, (minX + maxX) / 2, maxX];

  const nearest = (clientX: number) => {
    const left = box.current!.getBoundingClientRect().left;
    const v = minX + ((clientX - left - PAD.left) / w) * (maxX - minX);
    return xs.reduce((best, c) => (Math.abs(c - v) < Math.abs(best - v) ? c : best), xs[0]!);
  };
  const step = (by: number) => {
    const i = at === null ? (by > 0 ? -1 : xs.length) : xs.indexOf(at);
    setAt(xs[Math.max(0, Math.min(xs.length - 1, i + by))] ?? null);
  };
  const shown = at !== null && xs.includes(at) ? at : null;

  return (
    <figure className="chart">
      <figcaption id={id}>{title}</figcaption>
      <div
        ref={box}
        className="chart-box"
        role="group"
        aria-labelledby={id}
        aria-roledescription="biểu đồ"
        tabIndex={0}
        onPointerMove={(e) => xs.length && setAt(nearest(e.clientX))}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1);
          else if (e.key === 'ArrowLeft') step(-1);
          else return;
          e.preventDefault();
        }}
      >
        <svg width={width} height={height} aria-hidden>
          {levels.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={PAD.left + w} y1={py(v)} y2={py(v)} className="chart-grid" />
              <text x={PAD.left - 8} y={py(v) + 4} textAnchor="end">
                {y.format(v)}
              </text>
            </g>
          ))}
          {marksX.map((v) => (
            <text key={v} x={px(v)} y={height - 6} textAnchor="middle">
              {x.format(v)}
            </text>
          ))}
          {limit && limit.y < top && (
            <>
              <line x1={PAD.left} x2={PAD.left + w} y1={py(limit.y)} y2={py(limit.y)} className="chart-limit" />
              <text x={PAD.left + w} y={py(limit.y) - 5} textAnchor="end">
                {limit.label}
              </text>
            </>
          )}
          {shown !== null && (
            <line x1={px(shown)} x2={px(shown)} y1={PAD.top} y2={PAD.top + h} className="chart-cross" />
          )}
          {[...series].reverse().map((s) => (
            <g key={s.id} className={`chart-${s.tone}`}>
              <polyline points={s.points.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')} />
              {s.points
                .filter((p) => p.x === shown || s.points.length === 1)
                .map((p) => (
                  <circle key={p.x} cx={px(p.x)} cy={py(p.y)} r="4.5" />
                ))}
            </g>
          ))}
        </svg>
        {shown !== null && (
          <div
            className="chart-tip"
            role="status"
            style={px(shown) > width / 2 ? { right: width - px(shown) + 10 } : { left: px(shown) + 10 }}
          >
            <b>
              {x.label} {x.format(shown)}
            </b>
            {series.map((s) => {
              const p = s.points.find((q) => q.x === shown);
              return (
                p && (
                  <span key={s.id}>
                    <i className={`key key-${s.tone}`} aria-hidden /> {series.length > 1 && `${s.name}: `}
                    {y.format(p.y)}
                  </span>
                )
              );
            })}
          </div>
        )}
      </div>
    </figure>
  );
}

export function Legend({ series }: { series: Pick<Series, 'id' | 'name' | 'tone'>[] }) {
  return (
    <ul className="legend">
      {series.map((s) => (
        <li key={s.id}>
          <i className={`key key-${s.tone}`} aria-hidden /> {s.name}
        </li>
      ))}
    </ul>
  );
}
