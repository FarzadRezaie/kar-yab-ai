// One tiny client for any OpenAI-compatible chat API:
// OpenAI, Groq, OpenRouter, Google Gemini (OpenAI endpoint), Ollama (local), LM Studio …
// Set LLM_BASE_URL, LLM_API_KEY, LLM_MODEL in .env. `--mock` runs without any key.

import { AsyncLocalStorage } from 'node:async_hooks';

// A visitor may bring their own free Gemini key; it is used only for their own requests and never stored.
export const userKey = new AsyncLocalStorage();
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';

const cfg = () => {
  const own = userKey.getStore();
  const base = own ? GEMINI : (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  return {
  provider: own ? '' : (process.env.LLM_PROVIDER || '').toLowerCase(),
  base,
  key: own || process.env.LLM_API_KEY || '',
  model: own ? 'gemini-2.5-flash' : process.env.LLM_MODEL || 'gpt-4o-mini',
  temperature: Number(process.env.LLM_TEMPERATURE || 0.4),
  // Gemini 2.5 "thinks" before answering and would spend our small token budget on it.
  // Our agents give short structured answers, so thinking is off by default for Gemini.
  reasoning: process.env.LLM_REASONING_EFFORT || (base.includes('generativelanguage.googleapis.com') ? 'none' : ''),
  };
};

// No key + the default OpenAI URL can only fail, so fall back to the demo instead of erroring on the first click.
export const isMock = () => {
  const c = cfg();
  if (userKey.getStore()) return false;
  return c.provider === 'mock' || process.argv.includes('--mock') || (!c.key && c.base.includes('api.openai.com'));
};

async function post(body, signal) {
  const c = cfg();
  const res = await fetch(`${c.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(c.key ? { Authorization: `Bearer ${c.key}` } : {}) },
    body: JSON.stringify({ model: c.model, temperature: c.temperature, ...(c.reasoning ? { reasoning_effort: c.reasoning } : {}), ...body }),
    signal,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`LLM ${res.status}: ${t.slice(0, 300)}`);
  }
  return res;
}

/** Stream a reply token by token. onToken(text) is called for each piece. Returns the full text. */
export async function streamChat(messages, onToken, { signal, maxTokens = 1600 } = {}) {
  const res = await post({ messages, stream: true, max_tokens: maxTokens }, signal);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '', full = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return full.trim();
      try {
        const piece = JSON.parse(data).choices?.[0]?.delta?.content;
        if (piece) { full += piece; onToken(piece); }
      } catch { /* ignore keep-alive lines */ }
    }
  }
  return full.trim();
}

/** One-shot call that must return JSON. */
export async function jsonChat(messages, { signal, maxTokens = 1200 } = {}) {
  const res = await post({ messages, max_tokens: maxTokens, temperature: 0.2 }, signal);
  const data = await res.json();
  return parseJson(data.choices?.[0]?.message?.content || '');
}

export function parseJson(text) {
  const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}


/** Demo mode: type out a canned text so the UI can be tried without a key. */
export async function mockStream(text, onToken, { signal, speed = 14 } = {}) {
  const words = text.split(/(\s+)/);
  for (const w of words) {
    if (signal?.aborted) break;
    onToken(w);
    await new Promise((r) => setTimeout(r, w.trim() ? speed : 0));
  }
  return text;
}
