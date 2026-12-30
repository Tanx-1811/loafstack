import { useId } from 'react';
import type { ParamDef } from '../lessons/types.ts';
import type { Params, ParamValue } from '../sim/types.ts';
import { useProgress } from '../state/progress.ts';

export function Control({
  def,
  value,
  onChange,
}: {
  def: ParamDef;
  value: ParamValue;
  onChange: (v: ParamValue) => void;
}) {
  const id = useId();
  const names = useProgress((s) => s.names);
  const label = names === 'shop' ? def.shop : def.tech;

  if (def.type === 'toggle')
    return (
      <label className="control control-toggle">
        <span className="control-label">
          {label}
          {def.help && <small>{def.help}</small>}
        </span>
        <input type="checkbox" role="switch" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
      </label>
    );

  if (def.type === 'choice')
    return (
      <fieldset className="control">
        <legend className="control-label">{label}</legend>
        <div className="segments">
          {def.options.map((o) => (
            <label key={o.v} className={o.v === value ? 'on' : ''}>
              <input type="radio" name={id} checked={o.v === value} onChange={() => onChange(o.v)} />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
    );

  const v = Number(value);
  const text = def.format ? def.format(v) : String(v);
  return (
    <div className="control">
      <div className="control-row">
        <label className="control-label" htmlFor={id}>
          {label}
          {def.help && <small>{def.help}</small>}
        </label>
        <output htmlFor={id}>{text}</output>
      </div>
      <input
        id={id}
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={v}
        aria-valuetext={text}
        style={{ '--fill': `${((v - def.min) / (def.max - def.min)) * 100}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Controls({
  defs,
  params,
  onChange,
}: {
  defs: ParamDef[];
  params: Params;
  onChange: (patch: Params) => void;
}) {
  return (
    <div className="controls">
      {defs.map((d) => (
        <Control key={d.id} def={d} value={params[d.id]!} onChange={(v) => onChange({ [d.id]: v })} />
      ))}
    </div>
  );
}

/** Reads settings from a shared link, ignoring anything out of range. */
export function paramsFromQuery(defs: ParamDef[], query: URLSearchParams): Params {
  const out: Params = {};
  for (const d of defs) {
    const raw = query.get(d.id);
    if (raw === null) continue;
    if (d.type === 'toggle') out[d.id] = raw === '1';
    else if (d.type === 'choice') {
      if (d.options.some((o) => o.v === raw)) out[d.id] = raw;
    } else {
      const n = Number(raw);
      if (Number.isFinite(n)) out[d.id] = Math.min(d.max, Math.max(d.min, n));
    }
  }
  return out;
}

export function queryFromParams(defs: ParamDef[], params: Params): string {
  const q = new URLSearchParams();
  for (const d of defs) {
    const v = params[d.id];
    if (v === d.def || v === undefined) continue;
    q.set(d.id, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const text = q.toString();
  return text ? `?${text}` : '';
}
