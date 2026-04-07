const DEFAULT_BASE_URL = process.env.NVIDIA_NIM_BASE_URL || "https://integrate.api.nvidia.com";
const DEFAULT_MODEL = process.env.NVIDIA_NIM_MODEL || "meta/llama-3.3-70b-instruct";

export function hasNimCredentials() {
  return Boolean(process.env.NVIDIA_NIM_API_KEY);
}

export async function generateGroundedAnswer({
  question,
  groundingContext,
  citations,
  conversation = []
}) {
  const apiKey = process.env.NVIDIA_NIM_API_KEY;

  if (!apiKey) {
    throw new Error("Missing NVIDIA_NIM_API_KEY");
  }

  const messages = [
    {
      role: "system",
      content:
        "You are a customer support assistant. Answer only from the provided support pages. " +
        "Do not invent policy details. If the answer is not fully supported by the pages, say that you do not have enough verified information. " +
        "Keep the answer concise, practical, and include inline citations like [PAGE-101]."
    },
    ...conversation.slice(-4),
    {
      role: "user",
      content:
        `Customer question: ${question}\n\n` +
        `Verified support pages:\n${groundingContext}\n\n` +
        `You may cite only these page ids: ${citations.join(", ")}.`
    }
  ];

  const response = await fetch(`${DEFAULT_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      messages,
      temperature: 0.1,
      top_p: 0.7,
      max_tokens: 400
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`NVIDIA NIM request failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "I could not generate a response.";
}
