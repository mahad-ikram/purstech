// lib/ai-router.ts
// 3-Tier $0/month AI Router (Gemini Free Tier -> Groq Free Tier fallback)
// Automatically checks & updates Supabase api_quota_ledger (80% soft / 95% hard stop).

import { createAdminClient } from "@/lib/supabase";

export type AiTier = "complex" | "standard" | "fast";

interface RouteResult {
  text: string;
  provider: "gemini" | "groq";
  model: string;
}

const GEMINI_MODELS: Record<AiTier, string> = {
  complex:  process.env.GEMINI_MODEL_COMPLEX || "gemini-3.8-flash",
  standard: process.env.GEMINI_MODEL_STANDARD || "gemini-3.5-flash-lite",
  fast:     process.env.GEMINI_MODEL_FAST || "gemini-3.1-flash-lite",
};

const GROQ_MODELS: Record<AiTier, string> = {
  complex:  "openai/gpt-oss-120b",
  standard: "qwen/qwen3.8-27b",
  fast:     "openai/gpt-oss-20b",
};

async function checkQuota(provider: "gemini" | "groq"): Promise<"ok" | "soft_throttle" | "hard_stop"> {
  try {
    const sb = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await sb
      .from("api_quota_ledger")
      .select("requests_used, daily_limit")
      .eq("provider", provider)
      .eq("metric_date", today)
      .maybeSingle();
    if (!data || !data.daily_limit) return "ok";
    const ratio = data.requests_used / data.daily_limit;
    if (ratio >= 0.95) return "hard_stop";
    if (ratio >= 0.80) return "soft_throttle";
    return "ok";
  } catch {
    return "ok";
  }
}

async function recordUsage(provider: "gemini" | "groq", tokensEst: number) {
  try {
    const sb = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await sb
      .from("api_quota_ledger")
      .select("id, requests_used, tokens_used, daily_limit")
      .eq("provider", provider)
      .eq("metric_date", today)
      .maybeSingle();

    const nextReq = (data?.requests_used ?? 0) + 1;
    const nextTok = Number(data?.tokens_used ?? 0) + tokensEst;
    const limit = data?.daily_limit ?? 1000;
    const ratio = nextReq / limit;
    const status = ratio >= 0.95 ? "hard_stop" : ratio >= 0.80 ? "soft_throttle" : "ok";

    await sb.from("api_quota_ledger").upsert(
      {
        provider,
        metric_date: today,
        requests_used: nextReq,
        tokens_used: nextTok,
        daily_limit: limit,
        status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "provider,metric_date" }
    );
  } catch {
    // Non-blocking telemetry
  }
}

async function callGemini(prompt: string, model: string, systemPrompt?: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not configured");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!text) throw new Error("Empty Gemini response");
  return text;
}

async function callGroq(prompt: string, model: string, systemPrompt?: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY not configured");
  const messages = [
    ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
    { role: "user", content: prompt },
  ];
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ model, messages, temperature: 0.3 }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || "";
  if (!text) throw new Error("Empty Groq response");
  return text;
}

export async function runFreeAi(
  prompt: string,
  opts: { tier?: AiTier; systemPrompt?: string; preferProvider?: "gemini" | "groq" } = {}
): Promise<RouteResult> {
  const tier = opts.tier ?? "standard";
  const order: ("gemini" | "groq")[] =
    opts.preferProvider === "groq" ? ["groq", "gemini"] : ["gemini", "groq"];

  let lastErr: unknown;
  for (const provider of order) {
    const qStatus = await checkQuota(provider);
    if (qStatus === "hard_stop") continue;
    const effectiveTier: AiTier = qStatus === "soft_throttle" && tier === "complex" ? "standard" : tier;

    try {
      if (provider === "gemini") {
        const model = GEMINI_MODELS[effectiveTier];
        const text = await callGemini(prompt, model, opts.systemPrompt);
        await recordUsage("gemini", Math.ceil((prompt.length + text.length) / 4));
        return { text, provider: "gemini", model };
      } else {
        const model = GROQ_MODELS[effectiveTier];
        const text = await callGroq(prompt, model, opts.systemPrompt);
        await recordUsage("groq", Math.ceil((prompt.length + text.length) / 4));
        return { text, provider: "groq", model };
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`All free AI providers exhausted or unconfigured: ${String(lastErr)}`);
}
