const providers = {
  groq: { keyName: "GROQ_API_KEY", model: "openai/gpt-oss-20b" },
  gemini: { keyName: "GEMINI_API_KEY", model: "gemini-3.1-flash-lite" },
  openai: { keyName: "OPENAI_API_KEY", model: "gpt-4.1-mini" },
};

function getProvider(env = process.env) {
  let name = env.BOOKING_ASSISTANT_PROVIDER?.trim().toLowerCase();
  if (!name) {
    const configured = Object.keys(providers).filter((provider) => env[providers[provider].keyName]?.trim());
    if (configured.length !== 1) return null;
    [name] = configured;
  }
  if (!Object.hasOwn(providers, name)) return null;
  const { keyName, model } = providers[name];
  const key = env[keyName]?.trim();
  if (!key) return null;
  return { name, key, model: env.BOOKING_ASSISTANT_MODEL?.trim() || model };
}

async function extractJson({ name, key, model }, instructions, input) {
  const signal = AbortSignal.timeout(12000);
  const headers = { "Content-Type": "application/json" };
  const options = { method: "POST", headers, signal, redirect: "error" };
  let url;
  let payload;

  if (name === "gemini") {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    headers["x-goog-api-key"] = key;
    payload = {
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts: [{ text: input }] }],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 1024,
        ...(model === providers.gemini.model && { thinkingConfig: { thinkingLevel: "MINIMAL" } }),
      },
    };
  } else {
    url = name === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    headers.Authorization = `Bearer ${key}`;
    payload = {
      model,
      response_format: { type: "json_object" },
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: input },
      ],
      ...(name === "openai" && { store: false }),
      ...(name === "groq" && /^openai\/gpt-oss-(20b|120b)$/.test(model) && { reasoning_effort: "low" }),
    };
  }

  const response = await fetch(url, { ...options, body: JSON.stringify(payload) });
  if (!response.ok) throw new Error("Trip interpretation unavailable");
  const body = await response.json();
  const content = name === "gemini"
    ? body.candidates?.[0]?.content?.parts?.filter((part) => !part.thought).map((part) => part.text).join("")
    : body.choices?.[0]?.message?.content;
  const result = JSON.parse(content);
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Invalid trip response");
  }
  return result;
}

module.exports = { getProvider, extractJson };
