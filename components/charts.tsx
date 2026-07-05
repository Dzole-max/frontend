"use client";

/** Chart components (Recharts). Conventions: thin marks, 4px rounded data
 * ends, hairline grid, muted axis ink, direct value labels (the relief
 * rule for sub-3:1 series colors), one axis per chart. */

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { likertColor, seriesColor } from "@/lib/colors";
import type { Distribution } from "@/lib/api";

const AXIS = { fontSize: 12, fill: "var(--ink-3)" } as const;
const GRID = "var(--grid)";

function pct(v: number): string {
  return `${v.toFixed(v >= 10 ? 0 : 1)}%`;
}

const tooltipStyle = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: 6,
    fontSize: 12.5,
    color: "var(--ink)",
  },
  cursor: { fill: "rgba(23,29,54,0.05)" },
} as const;

/** Horizontal option distribution (single/multi choice). */
export function OptionBars({
  distribution,
  options,
}: {
  distribution: Distribution;
  options: string[];
}) {
  const data = options.map((opt, i) => ({
    option: opt,
    pct: distribution.percentages?.[opt] ?? 0,
    count: distribution.counts?.[opt] ?? 0,
    fill: seriesColor(i),
  }));
  const height = Math.max(120, data.length * 44 + 30);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 48, top: 4 }}>
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" domain={[0, 100]} tick={AXIS} tickFormatter={pct} axisLine={false} tickLine={false} />
        <YAxis
          type="category"
          dataKey="option"
          width={170}
          tick={{ ...AXIS, fill: "var(--ink-2)" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          {...tooltipStyle}
          formatter={(value, _name, item) => [
            `${pct(Number(value))} (${(item.payload as { count: number }).count})`,
            "share",
          ]}
        />
        <Bar dataKey="pct" barSize={16} radius={[0, 4, 4, 0]}>
          {data.map((d) => (
            <Cell key={d.option} fill={d.fill} />
          ))}
          <LabelList
            dataKey="pct"
            position="right"
            formatter={(v) => pct(Number(v))}
            style={{ fontSize: 12, fill: "var(--ink)", fontFamily: "var(--font-mono)" }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Likert rating distribution: vertical bars on a sequential ramp. */
export function LikertBars({
  distribution,
  scaleMax,
}: {
  distribution: Distribution;
  scaleMax: number;
}) {
  const data = Array.from({ length: scaleMax }, (_, i) => {
    const rating = String(i + 1);
    return {
      rating,
      pct: distribution.percentages?.[rating] ?? 0,
      count: distribution.counts?.[rating] ?? 0,
      fill: likertColor(i + 1, scaleMax),
    };
  });
  return (
    <div>
      <ResponsiveContainer width="100%" height={190}>
        <BarChart data={data} margin={{ top: 18, right: 8, left: 8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="rating" tick={AXIS} axisLine={{ stroke: "var(--line)" }} tickLine={false} />
          <YAxis hide domain={[0, "dataMax"]} />
          <Tooltip
            {...tooltipStyle}
            formatter={(value, _name, item) => [
              `${pct(Number(value))} (${(item.payload as { count: number }).count})`,
              "share",
            ]}
          />
          <Bar dataKey="pct" barSize={26} radius={[4, 4, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.rating} fill={d.fill} />
            ))}
            <LabelList
              dataKey="pct"
              position="top"
              formatter={(v) => (Number(v) > 0 ? pct(Number(v)) : "")}
              style={{ fontSize: 11.5, fill: "var(--ink)", fontFamily: "var(--font-mono)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {distribution.mean != null && (
        <p className="mt-1 text-center text-xs text-ink-2">
          1 = strongly disagree · {scaleMax} = strongly agree · mean{" "}
          <span className="num font-medium text-ink">{distribution.mean.toFixed(2)}</span>
        </p>
      )}
    </div>
  );
}

/** Crosstab: one row of 100% stacked bars per segment. */
export function CrosstabStacks({
  segments,
  options,
  kind,
  scaleMax,
}: {
  segments: Record<string, Distribution>;
  options: string[];
  kind: string;
  scaleMax: number | null;
}) {
  const keys =
    kind === "likert"
      ? Array.from({ length: scaleMax ?? 5 }, (_, i) => String(i + 1))
      : options;
  const colorOf = (key: string, i: number) =>
    kind === "likert" ? likertColor(Number(key), scaleMax ?? 5) : seriesColor(i);

  const data = Object.entries(segments).map(([segment, dist]) => {
    const row: Record<string, string | number> = { segment, n: dist.n };
    for (const key of keys) row[key] = dist.percentages?.[key] ?? 0;
    return row;
  });
  const height = Math.max(110, data.length * 40 + 40);

  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4 }}>
          <XAxis type="number" domain={[0, 100]} tick={AXIS} tickFormatter={pct} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="segment"
            width={120}
            tick={{ ...AXIS, fill: "var(--ink-2)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            {...tooltipStyle}
            formatter={(value, name) => [pct(Number(value)), String(name)]}
          />
          {keys.map((key, i) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="s"
              fill={colorOf(key, i)}
              stroke="var(--surface)"
              strokeWidth={2}
              barSize={18}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {keys.map((key, i) => (
          <span key={key} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: colorOf(key, i) }} />
            {key}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A/B win rate with bootstrap CI. */
export function WinRate({
  ab,
}: {
  ab: { option_a: string; option_b: string; n: number; win_rate_a: number | null; ci95: [number, number] | null };
}) {
  if (ab.win_rate_a == null || ab.ci95 == null) return null;
  const a = ab.win_rate_a;
  return (
    <div className="rounded-md border border-line bg-paper px-4 py-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{ab.option_a}</span>
        <span className="font-medium">{ab.option_b}</span>
      </div>
      <div className="relative mt-2 h-4 overflow-hidden rounded-[4px]">
        <div className="absolute inset-0" style={{ background: seriesColor(1) }} />
        <div
          className="absolute inset-y-0 left-0 border-r-2 border-white"
          style={{ width: `${a}%`, background: seriesColor(0) }}
        />
        {/* CI band */}
        <div
          className="absolute inset-y-0 border-x border-white/80 bg-white/25"
          style={{ left: `${ab.ci95[0]}%`, width: `${ab.ci95[1] - ab.ci95[0]}%` }}
        />
      </div>
      <div className="num mt-1.5 flex justify-between text-xs text-ink-2">
        <span>
          {pct(a)} <span className="text-ink-3">(95% CI {pct(ab.ci95[0])}–{pct(ab.ci95[1])})</span>
        </span>
        <span>{pct(100 - a)}</span>
      </div>
    </div>
  );
}

/** Van Westendorp price sensitivity curves. */
export function VanWestendorpChart({
  vw,
  currency = "$",
}: {
  vw: { prices: number[]; curves: Record<string, number[]>; intersections: Record<string, number | null> };
  currency?: string;
}) {
  const CURVE_META: { key: string; label: string; color: string }[] = [
    { key: "too_cheap", label: "Too cheap", color: seriesColor(1) },
    { key: "cheap", label: "Cheap / bargain", color: seriesColor(0) },
    { key: "expensive", label: "Expensive", color: seriesColor(2) },
    { key: "too_expensive", label: "Too expensive", color: seriesColor(5) },
  ];
  const data = vw.prices.map((price, i) => ({
    price,
    ...Object.fromEntries(CURVE_META.map((c) => [c.key, vw.curves[c.key]?.[i] ?? 0])),
  }));
  const opp = vw.intersections.opp;
  return (
    <div>
      <ResponsiveContainer width="100%" height={270}>
        <LineChart data={data} margin={{ top: 24, right: 16, left: 8 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            dataKey="price"
            tick={AXIS}
            tickFormatter={(v: number) => `${currency}${v.toFixed(0)}`}
            axisLine={{ stroke: "var(--line)" }}
            tickLine={false}
          />
          <YAxis tick={AXIS} tickFormatter={pct} axisLine={false} tickLine={false} width={44} />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(v) => `${currency}${Number(v).toFixed(2)}`}
            formatter={(value, name) => [
              pct(Number(value)),
              CURVE_META.find((c) => c.key === name)?.label ?? String(name),
            ]}
          />
          {opp != null && (
            <ReferenceLine
              x={opp}
              stroke="var(--ink)"
              strokeDasharray="4 3"
              label={{
                value: `OPP ${currency}${opp.toFixed(2)}`,
                fill: "var(--ink)",
                fontSize: 11,
                position: "top",
              }}
            />
          )}
          {CURVE_META.map((c) => (
            <Line
              key={c.key}
              dataKey={c.key}
              stroke={c.color}
              strokeWidth={2}
              dot={false}
              type="monotone"
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {CURVE_META.map((c) => (
          <span key={c.key} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
            <span className="h-0.5 w-4 rounded" style={{ background: c.color }} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Real vs synthetic scatter with the identity line (Validation Lab). */
export function IdentityScatter({
  points,
}: {
  points: { real: number; synthetic: number; label: string }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart margin={{ top: 12, right: 16, bottom: 8, left: 8 }}>
        <CartesianGrid stroke={GRID} />
        <XAxis
          type="number"
          dataKey="real"
          name="Real"
          domain={[0, 100]}
          tick={AXIS}
          tickFormatter={pct}
          axisLine={{ stroke: "var(--line)" }}
          tickLine={false}
          label={{ value: "Real %", position: "insideBottom", offset: -4, fill: "var(--ink-3)", fontSize: 12 }}
        />
        <YAxis
          type="number"
          dataKey="synthetic"
          name="Synthetic"
          domain={[0, 100]}
          tick={AXIS}
          tickFormatter={pct}
          axisLine={false}
          tickLine={false}
          width={48}
          label={{ value: "Synthetic %", angle: -90, position: "insideLeft", fill: "var(--ink-3)", fontSize: 12 }}
        />
        {/* identity line via reference segment */}
        <ReferenceLine
          segment={[
            { x: 0, y: 0 },
            { x: 100, y: 100 },
          ]}
          stroke="var(--ink-3)"
          strokeDasharray="5 4"
        />
        <Tooltip
          {...tooltipStyle}
          formatter={(value, name) => [pct(Number(value)), String(name)]}
          labelFormatter={() => ""}
          content={undefined}
        />
        <Scatter data={points} fill={seriesColor(0)} fillOpacity={0.85} stroke="var(--surface)" strokeWidth={1} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
