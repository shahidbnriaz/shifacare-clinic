// AI helper: askJSON(prompt, schema) -> parsed object matching the JSON schema.
// Provider is chosen by AI_PROVIDER in .env ("openrouter", "anthropic" or "gemini").
import Anthropic from '@anthropic-ai/sdk';

const provider = () => (process.env.AI_PROVIDER || 'openrouter').toLowerCase();
const KEYS = { openrouter: 'OPENROUTER_API_KEY', anthropic: 'ANTHROPIC_API_KEY', gemini: 'GEMINI_API_KEY' };
export const aiStatus = () => ({
  provider: provider(),
  aiKey: Boolean(process.env[KEYS[provider()]]),
});

const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'anthropic/claude-sonnet-5.5';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

let anthropic;
async function claudeJSON(prompt, schema, system) {
  anthropic ??= new Anthropic(); // reads ANTHROPIC_API_KEY
  // Forced tool call = reliable structured output
  const msg = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4096,
    system,
    tools: [{ name: 'respond', description: 'Return the answer in this structure', input_schema: schema }],
    tool_choice: { type: 'tool', name: 'respond' },
    messages: [{ role: 'user', content: prompt }],
  });
  const block = msg.content.find((b) => b.type === 'tool_use');
  if (!block) throw new Error('AI returned no structured output');
  return block.input;
}

// OpenRouter (OpenAI-compatible). Uses strict JSON-schema output (forced tool calls are not supported by Claude 5.5).
// strict mode needs additionalProperties:false on every object
const strictify = (s) => {
  if (!s || typeof s !== 'object') return s;
  const o = Array.isArray(s) ? s.map(strictify) : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, strictify(v)]));
  if (o.type === 'object' && o.additionalProperties === undefined) o.additionalProperties = false;
  return o;
};
async function openrouterJSON(prompt, schema, system) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      max_tokens: 4096,
      messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }],
      response_format: { type: 'json_schema', json_schema: { name: 'respond', strict: true, schema: strictify(schema) } },
    }),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error?.metadata?.raw || data.error?.message || `OpenRouter error ${res.status}`);
  const text = data.choices?.[0]?.message?.content?.replace(/^\s*```(?:json)?|```\s*$/g, '');
  if (!text) throw new Error('AI returned no output');
  return JSON.parse(text);
}

async function geminiJSON(prompt, schema, system) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Gemini error ${res.status}`);
  return JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}');
}

export async function askJSON(prompt, schema, { system } = {}) {
  if (!aiStatus().aiKey) throw new Error(`No API key set for ${provider()} — add it to .env`);
  const p = provider();
  if (p === 'gemini') return geminiJSON(prompt, schema, system);
  if (p === 'anthropic') return claudeJSON(prompt, schema, system);
  return openrouterJSON(prompt, schema, system);
}
