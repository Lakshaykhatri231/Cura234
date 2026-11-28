// Server-only. One client for any OpenAI-compatible chat completions endpoint
// (OpenRouter by default; Groq and Gemini's compatible endpoint work unchanged).
// Keys are read from the environment at request time and never sent to the browser.

export interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
const DEFAULT_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

/** Null when no key is set. Missing variables must never crash the app. */
export function llmConfig(): LlmConfig | null {
  const apiKey = (process.env.LLM_API_KEY ?? "").trim();
  if (!apiKey || apiKey === "your-api-key-here") return null;
  return {
    apiKey,
    baseUrl: (process.env.LLM_BASE_URL ?? "").trim().replace(/\/+$/, "") || DEFAULT_BASE_URL,
    model: (process.env.LLM_MODEL ?? "").trim() || DEFAULT_MODEL,
  };
}

export async function chat(
  config: LlmConfig,
  system: string,
  user: string,
  timeoutMs = 20000,
): Promise<string> {
  const res = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Status only: the body can echo the prompt, which contains patient speech.
    throw new Error(`LLM endpoint returned ${res.status}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM endpoint returned no content");
  return content;
}
