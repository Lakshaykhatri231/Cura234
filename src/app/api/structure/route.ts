// POST /api/structure: transcript lines in, grounded note out.
// With no key (or a failed / slow LLM call) the simulated model proposes instead.
// Either way the same grounding + safety layer has the last word.
import { NextResponse } from "next/server";
import type { TranscriptLine } from "@/types";
import { llmConfig, proposeWithLlm } from "@/lib/llm/client";
import { simulateNote } from "@/lib/llm/simulated";
import { groundNote } from "@/lib/llm/structure";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { lines?: TranscriptLine[]; patientId?: string; encounterId?: string; context?: string; forceMock?: boolean; threshold?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const lines = Array.isArray(body.lines) ? body.lines : [];
  const meta = { patientId: body.patientId ?? "", encounterId: body.encounterId ?? "", threshold: body.threshold };
  const { keySet } = llmConfig();

  if (keySet && !body.forceMock) {
    try {
      const raw = await proposeWithLlm(lines, body.context ?? "");
      return NextResponse.json({ note: groundNote(raw, lines, meta), engine: "llm", keySet });
    } catch (err) {
      console.warn("[structure] LLM failed, using the simulated model:", (err as Error).message);
    }
  }
  return NextResponse.json({ note: groundNote(simulateNote(lines, meta), lines, meta), engine: "simulated", keySet });
}
