"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendAnswer } from "@/lib/history/trends";
import { METRIC_LABELS } from "@/lib/history/trends";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export function TrendChart({ answer }: { answer: TrendAnswer }) {
  const isBp = answer.metric === "bp";
  const data = answer.points.map((p) => ({ date: shortDate(p.date), value: p.value, value2: p.value2 }));
  const all = answer.points.flatMap((p) => [p.value, p.value2 ?? p.value]);
  const pad = Math.max(2, (Math.max(...all) - Math.min(...all)) * 0.2);
  const domain: [number, number] = [Math.floor(Math.min(...all) - pad), Math.ceil(Math.max(...all) + pad)];

  return (
    <div className="h-64 w-full" role="img" aria-label={`${METRIC_LABELS[answer.metric]} chart. ${answer.text}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 24, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="#c5d3c8" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: "#55645b", fontSize: 13 }} stroke="#c5d3c8" />
          <YAxis domain={domain} tick={{ fill: "#55645b", fontSize: 13 }} stroke="#c5d3c8" width={44} unit={answer.unit.length <= 2 ? answer.unit : ""} />
          <Tooltip
            contentStyle={{ background: "#fbfdfa", border: "1px solid #c5d3c8", borderRadius: 4 }}
            formatter={(v, name) => [`${v} ${answer.unit}`, name === "value" ? (isBp ? "Systolic" : METRIC_LABELS[answer.metric]) : "Diastolic"]}
          />
          <Line type="monotone" dataKey="value" stroke="#1b3fa0" strokeWidth={2.5} dot={{ r: 4, fill: "#1b3fa0" }} isAnimationActive={false} />
          {isBp && <Line type="monotone" dataKey="value2" stroke="#1b3fa0" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: "#fbfdfa", stroke: "#1b3fa0" }} isAnimationActive={false} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
