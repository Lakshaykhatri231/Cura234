// Server only. The LLM key is read here and nowhere else. Missing env vars never throw.
import type { TranscriptLine } from "@/types";
import { SYSTEM_PROMPT, userPrompt } from "./prompts";

export function llmConfig() {
  const apiKey = process.env.LLM_API_KEY?.trim() || "";
  return {
    apiKey,
    baseUrl: (process.env.LLM_BASE_URL?.trim() || "https://openrouter.ai/api/v1").replace(/\/+$/, ""),
    model: process.env.LLM_MODEL?.trim() || "meta-llama/llama-3.3-70b-instruct:free",
    keySet: apiKey.length > 0 && apiKey !== "your-api-key-here",
  };
}

/** Asks any OpenAI-compatible endpoint for the note JSON. Throws on any failure or after 6 s. */
export async function proposeWithLlm(lines: TranscriptLine[], context: string): Promise<unknown> {
  const cfg = llmConfig();
  if (!cfg.keySet) throw new Error("key not set");
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt(lines, context) },
      ],
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "";
  const json = content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);
  return JSON.parse(json);
}
