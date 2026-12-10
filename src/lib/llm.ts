export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateChatOptions {
  systemPrompt: string;
  userMessage: string;
  history?: ChatTurn[];
  temperature?: number;
  maxTokens?: number;
}

function cleanApiKey(key?: string): string {
  if (!key) return "";
  return key.trim().replace(/^["']|["']$/g, "");
}

function getPreferredProvider(): "gemini" | "nvidia" | "huggingface" {
  const preferred = (process.env.LLM_PROVIDER || "auto").toLowerCase();
  const hasGemini = Boolean(cleanApiKey(process.env.GEMINI_API_KEY));
  const hasNvidia = Boolean(cleanApiKey(process.env.NVIDIA_NIM_API_KEY));
  const hasHf = Boolean(cleanApiKey(process.env.HUGGINGFACE_API_KEY));

  if (preferred === "nvidia" && hasNvidia) return "nvidia";
  if (preferred === "gemini" && hasGemini) return "gemini";
  if (preferred === "huggingface" && hasHf) return "huggingface";

  if (hasGemini) return "gemini";
  if (hasNvidia) return "nvidia";
  if (hasHf) return "huggingface";

  throw new Error(
    "No LLM API key configured. Please set GEMINI_API_KEY, NVIDIA_NIM_API_KEY, or HUGGINGFACE_API_KEY."
  );
}

/**
 * Generates a complete chat response using the configured LLM provider.
 */
export async function generateChatCompletion(
  options: GenerateChatOptions
): Promise<string> {
  const provider = getPreferredProvider();

  if (provider === "gemini") {
    return callGeminiGenerate(options);
  }
  if (provider === "nvidia") {
    return callOpenAICompatible(
      "https://integrate.api.nvidia.com/v1/chat/completions",
      cleanApiKey(process.env.NVIDIA_NIM_API_KEY),
      "meta/llama-3.1-70b-instruct",
      options
    );
  }
  return callOpenAICompatible(
    "https://router.huggingface.co/v1/chat/completions",
    cleanApiKey(process.env.HUGGINGFACE_API_KEY),
    "Qwen/Qwen2.5-72B-Instruct",
    options
  );
}

/**
 * Streams text chunks from the configured LLM provider.
 */
export async function* streamChatCompletion(
  options: GenerateChatOptions
): AsyncGenerator<string, void, unknown> {
  const provider = getPreferredProvider();

  if (provider === "gemini") {
    yield* streamGeminiGenerate(options);
    return;
  }

  // Fallback to non-streaming chunk yield for providers without SSE wired
  const full = await generateChatCompletion(options);
  if (full) {
    yield full;
  }
}

function buildGeminiPayload(options: GenerateChatOptions) {
  const history = (options.history || []).slice(-8);
  const contents = [
    ...history.map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    {
      role: "user",
      parts: [{ text: options.userMessage }],
    },
  ];

  return {
    systemInstruction: {
      parts: [{ text: options.systemPrompt }],
    },
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.5,
      maxOutputTokens: options.maxTokens ?? 1024,
    },
  };
}

async function callGeminiGenerate(options: GenerateChatOptions): Promise<string> {
  const apiKey = cleanApiKey(process.env.GEMINI_API_KEY);
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError: Error | null = null;

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildGeminiPayload(options)),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      lastError = new Error(`Gemini chat error (${res.status}): ${errText}`);
      if (res.status === 404) continue;
      throw lastError;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((p: { text?: string }) => p.text || "").join("")
      : "";

    if (!text.trim()) {
      throw new Error("Gemini returned an empty response.");
    }
    return text.trim();
  }

  throw lastError || new Error("Gemini chat request failed.");
}

async function* streamGeminiGenerate(
  options: GenerateChatOptions
): AsyncGenerator<string, void, unknown> {
  const apiKey = cleanApiKey(process.env.GEMINI_API_KEY);
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let response: Response | null = null;
  let lastError: Error | null = null;

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildGeminiPayload(options)),
      }
    );

    if (res.ok && res.body) {
      response = res;
      break;
    }

    const errText = await res.text().catch(() => res.statusText);
    lastError = new Error(`Gemini stream error (${res.status}): ${errText}`);
    if (res.status !== 404) {
      throw lastError;
    }
  }

  if (!response || !response.body) {
    throw lastError || new Error("Failed to open Gemini stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;

      try {
        const parsed = JSON.parse(jsonStr);
        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (typeof part?.text === "string" && part.text.length > 0) {
              yield part.text;
            }
          }
        }
      } catch {
        // Ignore partial/malformed SSE frames
      }
    }
  }
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  options: GenerateChatOptions
): Promise<string> {
  const history = (options.history || []).slice(-8);
  const messages = [
    { role: "system", content: options.systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: options.userMessage },
  ];

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.5,
      max_tokens: options.maxTokens ?? 1024,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(`Chat API failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Chat API returned an empty response.");
  }
  return String(content).trim();
}
