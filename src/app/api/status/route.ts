// GET /api/status: tells the UI whether an LLM key is set. Never exposes the key.
import { NextResponse } from "next/server";
import { llmConfig } from "@/lib/llm/client";

export const dynamic = "force-dynamic";

export function GET() {
  const { keySet, model } = llmConfig();
  return NextResponse.json({ keySet, model: keySet ? model : null });
}
