import { z } from "zod";
import { chat, llmConfig } from "@/lib/llm/client";
import { SYSTEM_PROMPT, transcriptPrompt } from "@/lib/llm/prompts";
import { parseModelReply } from "@/lib/llm/schema";
import { ground, structureSimulated, type StructureResponse } from "@/lib/llm/structure";
import type { TranscriptLine } from "@/types";

const body = z.object({
  lines: z
    .array(
      z.object({
        idx: z.number().int().nonnegative(),
        text: z.string().max(2000),
        speaker: z.enum(["doctor", "patient", "unclear", "side"]),
        confidence: z.number(),
        at: z.number(),
      }),
    )
    .max(600),
  allergies: z.array(z.string().max(100)).max(20).default([]),
});

export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const lines: TranscriptLine[] = parsed.data.lines;
  const { allergies } = parsed.data;

  const config = llmConfig();
  if (!config || lines.length === 0) {
    return Response.json(structureSimulated(lines, allergies));
  }

  // One retry: free models occasionally return broken JSON.
  let lastError = "unknown error";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const reply = await chat(config, SYSTEM_PROMPT, transcriptPrompt(lines));
      const result: StructureResponse = { ...ground(parseModelReply(reply), lines, allergies), model: config.model };
      return Response.json(result);
    } catch (err) {
      lastError = err instanceof Error ? err.message : "unknown error";
    }
  }
  return Response.json(structureSimulated(lines, allergies, lastError));
}
