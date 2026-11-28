"use client";
// Trend chart for recorded values. Every dot is a real reading; its tooltip names the
// source report or visit. Lines are labelled directly, with no legend to decode.
import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, LabelList, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendPoint } from "@/types";
import { fmtNumber } from "@/lib/text";

interface Props {
  points: TrendPoint[];
  names: [string, string?];
  unit: string;
  target?: { a: number; b?: number; label: string };
}

function Tip({ active, payload, names, unit }: { active?: boolean; payload?: { payload: TrendPoint }[]; names: Props["names"]; unit: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="glass max-w-64 rounded-2xl px-3 py-2.5 text-base shadow-2xl">
      <p className="label">{p.label}</p>
      <p className="mono mt-0.5 text-base font-semibold">
        {p.b !== undefined ? `${p.a}/${p.b}` : fmtNumber(p.a)} <span className="text-sm font-normal text-ink-2">{unit}</span>
      </p>
      <p className="text-sm text-ink-3">{names.filter(Boolean).join(" / ")}</p>
      <p className="mt-1.5 border-t border-line pt-1.5 text-sm text-ink-2">{p.source}</p>
    </div>
  );
}

export function TrendChart({ points, names, unit, target }: Props) {
  const gid = useId().replace(/:/g, "");
  const two = points.some((p) => p.b !== undefined);
  const values = points.flatMap((p) => [p.a, ...(p.b !== undefined ? [p.b] : [])]).concat(target ? [target.a, ...(target.b ? [target.b] : [])] : []);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, max * 0.02, 1);
  const last = points.length - 1;
  // Direct label on the last point of each line, value labels on every dot.
  const endLabel = (name: string, color: string) =>
    function EndLabel(props: { x?: number | string; y?: number | string; index?: number }) {
      return props.index === last ? (
        <text x={Number(props.x) + 12} y={Number(props.y) + 5} fill={color} fontSize={13} fontWeight={600} fontFamily="var(--font-mono)">
          {name}
        </text>
      ) : null;
    };

  return (
    <div className="h-72 w-full" role="img" aria-label={`${names.filter(Boolean).join(" and ")} over time, ${points.length} readings`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 26, right: 88, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 6" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--ink-3)", fontSize: 13, fontFamily: "var(--font-mono)" }} stroke="var(--line)" tickLine={false} axisLine={false} dy={6} />
          <YAxis domain={[Math.floor(min - pad), Math.ceil(max + pad)]} tick={{ fill: "var(--ink-3)", fontSize: 13, fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => fmtNumber(v)} />
          <Tooltip content={<Tip names={names} unit={unit} />} cursor={{ stroke: "var(--accent-line)", strokeWidth: 1.5 }} />
          {target && <ReferenceLine y={target.a} stroke="var(--danger)" strokeOpacity={0.55} strokeDasharray="5 5" label={{ value: target.label, position: "insideBottomRight", fill: "var(--ink-3)", fontSize: 12 }} />}
          {target?.b && <ReferenceLine y={target.b} stroke="var(--danger)" strokeOpacity={0.55} strokeDasharray="5 5" />}
          <Area type="monotone" dataKey="a" stroke="none" fill={`url(#fill-${gid})`} animationDuration={700} isAnimationActive />
          <Line type="monotone" dataKey="a" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" dot={{ r: 5, fill: "var(--bg)", stroke: "var(--accent)", strokeWidth: 2.5 }} activeDot={{ r: 8, fill: "var(--accent)", stroke: "var(--bg)", strokeWidth: 3 }} animationDuration={700}>
            <LabelList dataKey="a" position="top" offset={12} fill="var(--ink)" fontSize={13} fontFamily="var(--font-mono)" formatter={(v: unknown) => fmtNumber(Number(v))} />
            <LabelList content={endLabel(names[0], "var(--accent)")} />
          </Line>
          {two && (
            <Line type="monotone" dataKey="b" stroke="var(--saffron)" strokeWidth={3} strokeLinecap="round" dot={{ r: 5, fill: "var(--bg)", stroke: "var(--saffron)", strokeWidth: 2.5 }} activeDot={{ r: 8, fill: "var(--saffron)", stroke: "var(--bg)", strokeWidth: 3 }} animationDuration={700}>
              <LabelList dataKey="b" position="bottom" offset={12} fill="var(--ink)" fontSize={13} fontFamily="var(--font-mono)" />
              <LabelList content={endLabel(names[1] ?? "", "var(--saffron)")} />
            </Line>
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
