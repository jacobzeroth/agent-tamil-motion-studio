import type { ProviderId, ProviderStatus } from "../src/shared/api";
import type { StudioSettings } from "../src/shared/api";

interface CompleteOptions {
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

const PROVIDERS: { id: Exclude<ProviderId, "auto">; label: string }[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "gemini", label: "Google Gemini" },
  { id: "ollama", label: "Ollama (local)" },
  { id: "mock", label: "Deterministic (no model)" },
];

function env(name: string): string {
  return (process.env[name] || "").trim();
}

export function isProviderConfigured(id: Exclude<ProviderId, "auto">): boolean {
  switch (id) {
    case "openai":
      return Boolean(env("OPENAI_API_KEY"));
    case "anthropic":
      return Boolean(env("ANTHROPIC_API_KEY"));
    case "gemini":
      return Boolean(env("GEMINI_API_KEY") || env("GOOGLE_API_KEY"));
    case "ollama":
      return Boolean(env("OLLAMA_HOST") || env("OLLAMA_MODEL") || env("OLLAMA_ENABLE") === "1");
    case "mock":
      return true;
    default:
      return false;
  }
}

export function providerStatuses(): ProviderStatus[] {
  return PROVIDERS.map((provider) => ({
    id: provider.id,
    label: provider.label,
    configured: provider.id === "mock" ? true : isProviderConfigured(provider.id),
  })).filter((provider) => provider.id !== "mock" || Boolean(env("STUDIO_ENABLE_MOCK_PROVIDER")));
}

export function resolveProvider(settings: StudioSettings): Exclude<ProviderId, "auto"> | null {
  const requested = settings.llmProvider;
  if (requested !== "auto") {
    if (requested === "mock") return "mock";
    if (requested && isProviderConfigured(requested as Exclude<ProviderId, "auto">)) {
      return requested as Exclude<ProviderId, "auto">;
    }
    return null;
  }
  const order: Exclude<ProviderId, "auto">[] = ["openai", "anthropic", "gemini", "ollama"];
  return order.find((id) => isProviderConfigured(id)) ?? null;
}

async function readError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 400);
  } catch {
    return `${response.status} ${response.statusText}`;
  }
}

/**
 * Minimal multi-provider completion. We keep prompts small and require JSON
 * output, because the caller validates every field before applying it.
 */
export async function complete(
  provider: Exclude<ProviderId, "auto">,
  system: string,
  user: string,
  options: CompleteOptions = {},
): Promise<string> {
  if (provider === "mock") {
    throw new Error("The deterministic provider does not perform language-model calls.");
  }

  const maxTokens = options.maxTokens ?? 2400;
  const temperature = options.temperature ?? 0.5;
  const timeoutMs = options.timeoutMs ?? 120_000;

  if (provider === "openai") {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env("OPENAI_API_KEY")}`,
      },
      body: JSON.stringify({
        model: env("OPENAI_MODEL") || "gpt-4o-mini",
        temperature,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`OpenAI ${response.status}: ${await readError(response)}`);
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("OpenAI returned an empty response.");
    return content;
  }

  if (provider === "anthropic") {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env("ANTHROPIC_API_KEY"),
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: env("ANTHROPIC_MODEL") || "claude-3-5-sonnet-latest",
        max_tokens: maxTokens,
        temperature,
        system,
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Anthropic ${response.status}: ${await readError(response)}`);
    const data = (await response.json()) as {
      content?: { type: string; text?: string }[];
    };
    const text = (data.content ?? [])
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");
    if (!text) throw new Error("Anthropic returned an empty response.");
    return text;
  }

  if (provider === "gemini") {
    const key = env("GEMINI_API_KEY") || env("GOOGLE_API_KEY");
    const model = env("GEMINI_MODEL") || "gemini-2.0-flash";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    if (!response.ok) throw new Error(`Gemini ${response.status}: ${await readError(response)}`);
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");
    if (!text) throw new Error("Gemini returned an empty response.");
    return text;
  }

  if (provider === "ollama") {
    const host = (env("OLLAMA_HOST") || "http://127.0.0.1:11434").replace(/\/+$/, "");
    const response = await fetch(`${host}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: env("OLLAMA_MODEL") || "llama3.1",
        stream: false,
        format: "json",
        options: { temperature: 0.5, num_predict: maxTokens },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(Math.max(timeoutMs, 300_000)),
    });
    if (!response.ok) throw new Error(`Ollama ${response.status}: ${await readError(response)}`);
    const data = (await response.json()) as { message?: { content?: string } };
    const content = data.message?.content;
    if (!content) throw new Error("Ollama returned an empty response.");
    return content;
  }

  throw new Error(`Unknown provider: ${provider}`);
}
