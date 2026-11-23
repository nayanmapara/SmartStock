// Conversation API client (AP4). The browser never sees the Gemini key: questions go
// to the Flask API, which calls Gemini. If the API isn't running, answers come from
// the built-in mock answers so the page still works during demos.
import { SUGGESTIONS, answer as browserAnswer } from './mockAnswers.js';

// Empty in development (Vite forwards /api to Flask). Set VITE_API_BASE for a deployed API.
const BASE = import.meta.env.VITE_API_BASE ?? '';
const TIMEOUT_MS = 25000;

async function call(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
      signal: controller.signal,
    });
    const body = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

// history: [{ role: 'user' | 'assistant', text }]
export async function askSmartStock(question, history = []) {
  try {
    const { ok, status, body } = await call('/api/ask', {
      method: 'POST',
      body: JSON.stringify({ question, history }),
    });
    if (ok && body?.kind) return body;
    if (status === 400 && body?.message) return { kind: 'refused', text: body.message, mode: 'error' };
    throw new Error(`API answered ${status}`);
  } catch {
    return {
      ...browserAnswer(question),
      mode: 'browser',
      notice: "The SmartStock API isn't running, so this is a built-in answer. Start it with scripts/dev.",
    };
  }
}

export async function getAssistantStatus() {
  try {
    const { ok, body } = await call('/api/assistant/status');
    if (ok && body) return { ...body, reachable: true };
  } catch {
    /* falls through */
  }
  return { reachable: false, mode: 'browser', provider: 'none', model: null, suggestions: SUGGESTIONS, problems: [] };
}

export async function checkAssistant() {
  try {
    const { body } = await call('/api/assistant/check', { method: 'POST' });
    return body ?? { ok: false, message: 'No answer from the API.' };
  } catch {
    return { ok: false, message: "The SmartStock API isn't running. Start it with scripts/dev." };
  }
}

export const MODE_LABELS = {
  gemini: 'Gemini',
  offline: 'Built-in answers (no Gemini key)',
  fallback: 'Built-in answer',
  browser: 'Offline (API not running)',
  error: '',
};
