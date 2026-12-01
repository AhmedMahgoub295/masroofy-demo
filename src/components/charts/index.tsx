'use client';
import { useId, useState } from 'react';
import { useI18n } from '@/lib/i18n';

export interface BarPoint { key: string; label: string; income: number; expense: number }

/** Grouped income/expense bars built from flex boxes, so time naturally runs right-to-left in Arabic. */
export function BarChart({ points, height = 220 }: { points: BarPoint[]; height?: number }) {
  const { fmt, t } = useI18n();
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...points.flatMap((p) => [p.income, p.expense]));
  const step = niceStep(max, 4);
  const top = step * Math.ceil(max / step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const dense = points.length > 12;
  const every = points.length > 24 ? 5 : points.length > 12 ? 3 : 1;
  return (
    <div>
      <div className="flex gap-3" style={{ height }}>
        <div className="relative w-10 shrink-0 text-[10px] text-muted">
          {ticks.map((v) => <span key={v} className="num absolute end-0 -translate-y-1/2" style={{ bottom: `${(v / top) * 100}%` }}>{fmt.compact(v)}</span>)}
        </div>
        <div className="relative flex-1">
          {ticks.map((v) => <div key={v} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(v / top) * 100}%` }} />)}
          <div className="absolute inset-0 flex items-stretch justify-around gap-[3px]">
            {points.map((p, i) => (
              <div key={p.key} className="relative flex min-w-0 flex-1 items-end justify-center gap-[2px]" onMouseEnter={() => setHover(p.key)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.key)} tabIndex={0} aria-label={`${p.label}: ${fmt.money(p.income)} / ${fmt.money(p.expense)}`}>
                <div className="bar-grow w-full max-w-[18px] rounded-t-md bg-accent" style={{ height: `${(p.income / top) * 100}%`, minHeight: p.income > 0 ? 2 : 0, animationDelay: `${i * 18}ms`, opacity: hover && hover !== p.key ? 0.4 : 1 }} />
                <div className="bar-grow w-full max-w-[18px] rounded-t-md bg-navy dark:bg-slate-400" style={{ height: `${(p.expense / top) * 100}%`, minHeight: p.expense > 0 ? 2 : 0, animationDelay: `${i * 18 + 40}ms`, opacity: hover && hover !== p.key ? 0.4 : 1 }} />
                {hover === p.key && (
                  <div className="pointer-events-none absolute -top-2 z-10 w-max -translate-y-full rounded-xl bg-navy px-3 py-2 text-xs text-white shadow-lift" style={{ left: '50%', transform: 'translate(-50%,-100%)' }}>
                    <div className="mb-1 font-bold">{p.label}</div>
                    <div className="flex items-center gap-2"><i className="size-2 rounded-full bg-emerald" />{t('t.income')} <b className="num ms-auto ps-3">{fmt.money(p.income)}</b></div>
                    <div className="flex items-center gap-2"><i className="size-2 rounded-full bg-slate-300" />{t('t.expense')} <b className="num ms-auto ps-3">{fmt.money(p.expense)}</b></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex gap-3">
        <div className="w-10 shrink-0" />
        <div className="flex min-w-0 flex-1 justify-around gap-[3px] text-[11px] text-muted">
          {points.map((p, i) => <span key={p.key} className={`num min-w-0 flex-1 truncate text-center ${dense && i % every !== 0 ? 'invisible' : ''}`}>{p.label}</span>)}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-5 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-accent" />{t('t.income')}</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-navy dark:bg-slate-400" />{t('t.expense')}</span>
      </div>
    </div>
  );
}
function niceStep(max: number, n: number) {
  const raw = max / n; const mag = 10 ** Math.floor(Math.log10(raw)); const r = raw / mag;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
}

export interface Slice { key: string; label: string; value: number; color: string }
export function Donut({ slices, center, sub, size = 168 }: { slices: Slice[]; center: string; sub: string; size?: number }) {
  const total = slices.reduce((a, b) => a + b.value, 0);
  const r = 62, c = 2 * Math.PI * r, gap = slices.length > 1 ? 3 : 0;
  let off = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="-rotate-90" width={size} height={size} role="img">
        <circle cx="80" cy="80" r={r} fill="none" stroke="rgb(var(--sunk))" strokeWidth="18" />
        {total > 0 && slices.map((s) => {
          const len = Math.max(0, (s.value / total) * c - gap);
          const el = <circle key={s.key} cx="80" cy="80" r={r} fill="none" stroke={s.color} strokeWidth="18" strokeLinecap="butt" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} style={{ transition: 'stroke-dasharray .7s ease' }} />;
          off += (s.value / total) * c; return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="num text-lg font-extrabold leading-tight">{center}</span>
        <span className="text-[11px] text-muted">{sub}</span>
      </div>
    </div>
  );
}

/** Smooth area/line chart. `rtl` mirrors the x-axis so time reads right-to-left in Arabic. */
export function AreaChart({ values, labels, color = '#16A085', height = 180, format }: { values: number[]; labels: string[]; color?: string; height?: number; format: (n: number) => string }) {
  const { isRtl } = useI18n();
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = height, pad = { t: 14, b: 4, l: 8, r: 8 };
  const min = Math.min(0, ...values), max = Math.max(1, ...values);
  const x = (i: number) => { const f = values.length === 1 ? 0.5 : i / (values.length - 1); return pad.l + (isRtl ? 1 - f : f) * (W - pad.l - pad.r); };
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const pts = values.map((v, i) => [x(i), y(v)] as const);
  const sorted = [...pts].sort((a, b) => a[0] - b[0]);
  const path = sorted.reduce((d, p, i, a) => { if (!i) return `M${p[0]},${p[1]}`; const q = a[i - 1], mx = (q[0] + p[0]) / 2; return `${d} C${mx},${q[1]} ${mx},${p[1]} ${p[0]},${p[1]}`; }, '');
  const area = `${path} L${sorted[sorted.length - 1][0]},${H} L${sorted[0][0]},${H} Z`;
  const zeroY = y(0);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {min < 0 && <line x1="0" x2={W} y1={zeroY} y2={zeroY} stroke="rgb(var(--line))" strokeDasharray="4 4" />}
        <path d={area} fill={`url(#${id})`} /><path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {pts.map((p, i) => <rect key={i} x={p[0] - W / values.length / 2} width={W / values.length} y={0} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />)}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-navy px-3 py-1.5 text-xs text-white shadow-lift" style={{ left: `${(pts[hover][0] / W) * 100}%` }}>
          <div className="font-bold">{labels[hover]}</div><div className="num">{format(values[hover])}</div>
        </div>
      )}
      <div className="mt-2 flex justify-between text-[11px] text-muted" dir={isRtl ? 'rtl' : 'ltr'}>{labels.map((l, i) => <span key={i} className="num">{l}</span>)}</div>
    </div>
  );
}

export function Ring({ pct, size = 64, stroke = 7, color = '#16A085', children }: { pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--sunk))" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
}
