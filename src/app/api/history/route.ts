import { z } from "zod";
import { chat, llmConfig } from "@/lib/llm/client";
import { HISTORY_SYSTEM_PROMPT } from "@/lib/llm/prompts";
import { extractJson } from "@/lib/llm/schema";

// Maps a spoken question the rule parser could not read to a records query.
// The answer itself is always computed from the patient's records in the
// browser; the model never sees or produces clinical values.
const body = z.object({ question: z.string().min(1).max(500) });

const query = z.object({
  metric: z.enum(["bp", "pulse", "weight", "temperature", "spo2", "hba1c", "sugar", "hb", "creatinine", "tsh"]),
  months: z.coerce.number().int().min(1).max(60).catch(6),
});

export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const config = llmConfig();
  if (!config) return Response.json({ query: null, reason: "key not set" });
  try {
    const reply = await chat(config, HISTORY_SYSTEM_PROMPT, parsed.data.question, 12000);
    const result = query.safeParse(extractJson(reply));
    return Response.json({ query: result.success ? result.data : null });
  } catch {
    return Response.json({ query: null });
  }
}
