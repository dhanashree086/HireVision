import React, { useState } from 'react';

interface TooltipState {
  x: number;
  y: number;
  title: string;
  detail: string;
}

function ChartTooltip({ tip }: { tip: TooltipState | null }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 shadow-sm"
      style={{
        left: `${Math.min(Math.max(tip.x, 12), 78)}%`,
        top: `${Math.max(tip.y - 10, 4)}px`,
        transform: 'translate(-50%, -100%)',
      }}
    >
      <div className="font-semibold text-slate-900">{tip.title}</div>
      <div className="font-mono-num text-slate-600">{tip.detail}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Histogram Chart
// ---------------------------------------------------------------------------
export interface HistogramSeries {
  label: string;
  color: string;
  values: number[];
}

export function HistogramChart({
  title,
  subtitle,
  series,
  minVal = 0,
  maxVal = 100,
  bins = 12,
  xUnit = '',
  referenceLine,
}: {
  title: string;
  subtitle?: string;
  series: HistogramSeries[];
  minVal?: number;
  maxVal?: number;
  bins?: number;
  xUnit?: string;
  referenceLine?: { value: number; label: string };
}) {
  const [tip, setTip] = useState<TooltipState | null>(null);
  const width = 560;
  const height = 240;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const span = Math.max(maxVal - minVal, 1);
  const binWidth = span / bins;

  const binTotals = new Array(bins).fill(0);
  const stackedCounts: number[][] = series.map((s) => {
    const counts = new Array(bins).fill(0);
    s.values.forEach((v) => {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - minVal) / binWidth)));
      counts[idx]++;
      binTotals[idx]++;
    });
    return counts;
  });

  const maxCount = Math.max(1, ...binTotals);
  const barSlotW = innerW / bins;
  const barW = Math.max(6, barSlotW - 4);

  return (
    <div className="relative rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {series.length > 1 && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {series.map((s) => (
              <span key={s.label} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="relative w-full">
        <ChartTooltip tip={tip} />
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + innerH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono-num"
                >
                  {Math.round(maxCount * t)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: bins }, (_, bIdx) => {
            const x = padL + bIdx * barSlotW + (barSlotW - barW) / 2;
            const rangeStart = (minVal + bIdx * binWidth).toFixed(0);
            const rangeEnd = (minVal + (bIdx + 1) * binWidth).toFixed(0);
            let yCursor = padT + innerH;

            return (
              <g key={bIdx}>
                {series.map((s, sIdx) => {
                  const count = stackedCounts[sIdx][bIdx];
                  if (count === 0) return null;
                  const segH = (count / maxCount) * innerH;
                  yCursor -= segH;
                  const segY = yCursor;
                  return (
                    <rect
                      key={s.label}
                      x={x}
                      y={segY}
                      width={barW}
                      height={Math.max(segH, 1)}
                      rx={1.5}
                      fill={s.color}
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      onMouseEnter={() =>
                        setTip({
                          x: ((x + barW / 2) / width) * 100,
                          y: segY,
                          title: `${s.label} (${rangeStart}–${rangeEnd}${xUnit})`,
                          detail: `${count} candidates`,
                        })
                      }
                      onMouseLeave={() => setTip(null)}
                    />
                  );
                })}
                {bIdx % 2 === 0 && (
                  <text
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono-num"
                  >
                    {rangeStart}
                    {xUnit}
                  </text>
                )}
              </g>
            );
          })}

          {referenceLine &&
            referenceLine.value >= minVal &&
            referenceLine.value <= maxVal && (
              <g>
                <line
                  x1={padL + ((referenceLine.value - minVal) / span) * innerW}
                  y1={padT}
                  x2={padL + ((referenceLine.value - minVal) / span) * innerW}
                  y2={padT + innerH}
                  stroke="#DC2626"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                <text
                  x={padL + ((referenceLine.value - minVal) / span) * innerW + 4}
                  y={padT + 11}
                  className="fill-red-600 text-[10px] font-semibold"
                >
                  {referenceLine.label}
                </text>
              </g>
            )}
        </svg>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Grouped / Single Bar Chart
// ---------------------------------------------------------------------------
export interface BarGroupItem {
  category: string;
  bars: Array<{ label: string; value: number; color: string; suffix?: string }>;
}

export function GroupedBarChart({
  title,
  subtitle,
  data,
  yLabel = '',
  referenceLine,
}: {
  title: string;
  subtitle?: string;
  data: BarGroupItem[];
  yLabel?: string;
  referenceLine?: { value: number; label: string };
}) {
  const [tip, setTip] = useState<TooltipState | null>(null);
  const width = 560;
  const height = 245;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 46;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = data.flatMap((d) => d.bars.map((b) => b.value));
  if (referenceLine) allVals.push(referenceLine.value);
  const maxVal = Math.max(1, ...allVals) * 1.12;

  const legendItems = data[0]?.bars ?? [];
  const groupW = innerW / Math.max(data.length, 1);

  return (
    <div className="relative rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {legendItems.length > 1 && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {legendItems.map((b) => (
              <span key={b.label} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: b.color }}
                />
                {b.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="relative w-full">
        <ChartTooltip tip={tip} />
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + innerH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono-num"
                >
                  {Math.round(maxVal * t)}
                  {yLabel}
                </text>
              </g>
            );
          })}

          {data.map((group, gIdx) => {
            const gx = padL + gIdx * groupW;
            const nBars = group.bars.length;
            const singleW = Math.min(34, (groupW * 0.72) / Math.max(nBars, 1));
            const totalBarsW = singleW * nBars + (nBars - 1) * 4;
            const startX = gx + (groupW - totalBarsW) / 2;

            return (
              <g key={group.category}>
                {group.bars.map((bar, bIdx) => {
                  const bx = startX + bIdx * (singleW + 4);
                  const bh = Math.max(2, (bar.value / maxVal) * innerH);
                  const by = padT + innerH - bh;
                  return (
                    <g key={bar.label}>
                      <rect
                        x={bx}
                        y={by}
                        width={singleW}
                        height={bh}
                        rx={2}
                        fill={bar.color}
                        className="cursor-pointer transition-opacity hover:opacity-80"
                        onMouseEnter={() =>
                          setTip({
                            x: ((bx + singleW / 2) / width) * 100,
                            y: by,
                            title: `${group.category} · ${bar.label}`,
                            detail: `${bar.value.toFixed(1)}${bar.suffix ?? ''}`,
                          })
                        }
                        onMouseLeave={() => setTip(null)}
                      />
                      <text
                        x={bx + singleW / 2}
                        y={by - 4}
                        textAnchor="middle"
                        className="fill-slate-700 text-[9.5px] font-mono-num font-medium"
                      >
                        {Number.isInteger(bar.value) ? bar.value : bar.value.toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={gx + groupW / 2}
                  y={height - 16}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10px]"
                >
                  {group.category.length > 15
                    ? group.category.slice(0, 14) + '…'
                    : group.category}
                </text>
              </g>
            );
          })}

          {referenceLine && (
            <g>
              <line
                x1={padL}
                y1={padT + innerH - (referenceLine.value / maxVal) * innerH}
                x2={width - padR}
                y2={padT + innerH - (referenceLine.value / maxVal) * innerH}
                stroke="#DC2626"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              <text
                x={width - padR - 4}
                y={padT + innerH - (referenceLine.value / maxVal) * innerH - 5}
                textAnchor="end"
                className="fill-red-600 text-[10px] font-semibold"
              >
                {referenceLine.label}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Line Trend Chart
// ---------------------------------------------------------------------------
export function LineTrendChart({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle?: string;
  points: Array<{ xLabel: string; yValue: number; nCount: number }>;
}) {
  const [tip, setTip] = useState<TooltipState | null>(null);
  const width = 560;
  const height = 240;
  const padL = 42;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padL + innerW / 2
        : padL + (idx / (points.length - 1)) * innerW;
    const y = padT + innerH - (Math.min(100, Math.max(0, p.yValue)) / 100) * innerH;
    return { ...p, x, y };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="relative rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>

      <div className="relative w-full">
        <ChartTooltip tip={tip} />
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
          {[0, 25, 50, 75, 100].map((v) => {
            const y = padT + innerH - (v / 100) * innerH;
            return (
              <g key={v}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={v === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono-num"
                >
                  {v}%
                </text>
              </g>
            );
          })}

          {coords.length > 1 && (
            <path d={pathD} fill="none" stroke="#0F766E" strokeWidth={2.25} />
          )}

          {coords.map((c) => (
            <g key={c.xLabel}>
              <circle
                cx={c.x}
                cy={c.y}
                r={5}
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth={1.5}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setTip({
                    x: (c.x / width) * 100,
                    y: c.y,
                    title: `${c.xLabel} Touchpoints`,
                    detail: `${c.yValue.toFixed(1)}% joined (n=${c.nCount})`,
                  })
                }
                onMouseLeave={() => setTip(null)}
              />
              <text
                x={c.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-600 text-[10px] font-mono-num"
              >
                {c.xLabel}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Recruitment Funnel Chart
// ---------------------------------------------------------------------------
export function FunnelChart({
  title,
  subtitle,
  stages,
}: {
  title: string;
  subtitle?: string;
  stages: Array<{ stage: string; count: number; color: string }>;
}) {
  const maxN = Math.max(1, ...stages.map((s) => s.count));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="space-y-3 py-2">
        {stages.map((s) => {
          const pct = (s.count / maxN) * 100;
          return (
            <div key={s.stage} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{s.stage}</span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {s.count} ({pct.toFixed(0)}%)
                </span>
              </div>
              <div className="h-6 w-full overflow-hidden rounded bg-slate-100">
                <div
                  className="h-full rounded transition-all duration-300"
                  style={{ width: `${Math.max(pct, 3)}%`, backgroundColor: s.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Box Summary Chart (Assessment Score Comparison)
// ---------------------------------------------------------------------------
export interface BoxStat {
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  color: string;
}

export function BoxSummaryChart({
  title,
  subtitle,
  boxes,
}: {
  title: string;
  subtitle?: string;
  boxes: BoxStat[];
}) {
  const [tip, setTip] = useState<TooltipState | null>(null);
  const width = 560;
  const height = 240;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const slotW = innerW / Math.max(boxes.length, 1);

  const yPos = (val: number) => padT + innerH - (val / 100) * innerH;

  return (
    <div className="relative rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="relative w-full">
        <ChartTooltip tip={tip} />
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
          {[0, 25, 50, 75, 100].map((v) => {
            const y = yPos(v);
            return (
              <g key={v}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={v === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono-num"
                >
                  {v}
                </text>
              </g>
            );
          })}

          {boxes.map((b, idx) => {
            const cx = padL + idx * slotW + slotW / 2;
            const bw = Math.min(46, slotW * 0.45);
            const yMin = yPos(b.min);
            const yQ1 = yPos(b.q1);
            const yMed = yPos(b.median);
            const yQ3 = yPos(b.q3);
            const yMax = yPos(b.max);
            return (
              <g
                key={b.label}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setTip({
                    x: (cx / width) * 100,
                    y: yQ3,
                    title: b.label,
                    detail: `Min ${b.min.toFixed(1)} · Q1 ${b.q1.toFixed(1)} · Med ${b.median.toFixed(1)} · Q3 ${b.q3.toFixed(1)} · Max ${b.max.toFixed(1)}`,
                  })
                }
                onMouseLeave={() => setTip(null)}
              >
                <line x1={cx} y1={yMax} x2={cx} y2={yMin} stroke="#64748B" strokeWidth={1.5} />
                <line x1={cx - 10} y1={yMax} x2={cx + 10} y2={yMax} stroke="#64748B" strokeWidth={1.5} />
                <line x1={cx - 10} y1={yMin} x2={cx + 10} y2={yMin} stroke="#64748B" strokeWidth={1.5} />
                <rect
                  x={cx - bw / 2}
                  y={yQ3}
                  width={bw}
                  height={Math.max(2, yQ1 - yQ3)}
                  fill={b.color}
                  fillOpacity={0.22}
                  stroke={b.color}
                  strokeWidth={1.75}
                  rx={2}
                />
                <line
                  x1={cx - bw / 2}
                  y1={yMed}
                  x2={cx + bw / 2}
                  y2={yMed}
                  stroke="#0F172A"
                  strokeWidth={2.2}
                />
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10.5px]"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Horizontal Bar Chart (Feature Importance)
// ---------------------------------------------------------------------------
export function HorizontalBarChart({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number }>;
}) {
  const maxAbs = Math.max(0.01, ...items.map((i) => Math.abs(i.value)));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="space-y-2.5">
        {items.map((item) => {
          const pct = (Math.abs(item.value) / maxAbs) * 100;
          const isNeg = item.value < 0;
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono-num text-slate-900">
                  {item.value >= 0 ? '+' : ''}
                  {item.value.toFixed(4)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded bg-slate-100">
                <div
                  className="h-full rounded"
                  style={{
                    width: `${Math.max(pct, 2)}%`,
                    backgroundColor: isNeg ? '#D97706' : '#0F766E',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
