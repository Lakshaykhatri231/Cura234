import { llmConfig } from "@/lib/llm/client";

// Tells the browser which features have a key. Booleans and the model id only;
// never the key itself.
export const dynamic = "force-dynamic";

export async function GET() {
  const config = llmConfig();
  return Response.json({ llm: Boolean(config), model: config?.model ?? "simulated" });
}
