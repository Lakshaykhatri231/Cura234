"use client";
// Trend chart for recorded values. Every dot is a real reading; its tooltip names the
// source report or visit. Lines are labelled directly, with no legend to decode.
import { CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
    <div className="max-w-64 rounded-md border border-line bg-surface p-2 text-base">
      <p className="mono font-semibold">
        {p.b !== undefined ? `${p.a}/${p.b}` : fmtNumber(p.a)} {unit}
      </p>
      <p className="text-sm text-ink-2">{names.filter(Boolean).join(" / ")}</p>
      <p className="mt-1 text-sm">{p.source}</p>
    </div>
  );
}

export function TrendChart({ points, names, unit, target }: Props) {
  const two = points.some((p) => p.b !== undefined);
  const values = points.flatMap((p) => [p.a, ...(p.b !== undefined ? [p.b] : [])]).concat(target ? [target.a, ...(target.b ? [target.b] : [])] : []);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, max * 0.02, 1);
  const last = points.length - 1;
  // Direct label on the last point of each line, value labels on every dot.
  const endLabel = (name: string) =>
    function EndLabel(props: { x?: number | string; y?: number | string; index?: number }) {
      return props.index === last ? (
        <text x={Number(props.x) + 10} y={Number(props.y) + 5} fill="var(--ink)" fontSize={14} fontWeight={600}>
          {name}
        </text>
      ) : null;
    };

  return (
    <div className="h-72 w-full" role="img" aria-label={`${names.filter(Boolean).join(" and ")} over time, ${points.length} readings`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 24, right: 84, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--ink-2)", fontSize: 14 }} stroke="var(--line)" tickLine={false} />
          <YAxis domain={[Math.floor(min - pad), Math.ceil(max + pad)]} tick={{ fill: "var(--ink-2)", fontSize: 14, fontFamily: "var(--font-mono)" }} stroke="var(--line)" tickLine={false} width={64} tickFormatter={(v: number) => fmtNumber(v)} />
          <Tooltip content={<Tip names={names} unit={unit} />} cursor={{ stroke: "var(--line)" }} />
          {target && <ReferenceLine y={target.a} stroke="var(--ink-2)" strokeDasharray="4 4" label={{ value: target.label, position: "insideBottomRight", fill: "var(--ink-2)", fontSize: 13 }} />}
          {target?.b && <ReferenceLine y={target.b} stroke="var(--ink-2)" strokeDasharray="4 4" />}
          <Line type="linear" dataKey="a" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 5, fill: "var(--accent)", strokeWidth: 0 }} activeDot={{ r: 7 }} animationDuration={240}>
            <LabelList dataKey="a" position="top" offset={10} fill="var(--ink)" fontSize={13} fontFamily="var(--font-mono)" formatter={(v: unknown) => fmtNumber(Number(v))} />
            <LabelList content={endLabel(names[0])} />
          </Line>
          {two && (
            <Line type="linear" dataKey="b" stroke="var(--ink-2)" strokeWidth={2.5} dot={{ r: 5, fill: "var(--surface)", stroke: "var(--ink-2)", strokeWidth: 2 }} activeDot={{ r: 7 }} animationDuration={240}>
              <LabelList dataKey="b" position="bottom" offset={10} fill="var(--ink)" fontSize={13} fontFamily="var(--font-mono)" />
              <LabelList content={endLabel(names[1] ?? "")} />
            </Line>
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
