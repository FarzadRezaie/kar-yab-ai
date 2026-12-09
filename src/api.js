// Every call to the server lives here.

// A visitor's own Gemini key (optional) lives only in their browser and is sent with their requests.
export const getOwnKey = () => { try { return localStorage.getItem('karyab-key') || ''; } catch { return ''; } };
export const setOwnKey = (k) => { try { k ? localStorage.setItem('karyab-key', k) : localStorage.removeItem('karyab-key'); } catch { /* private mode */ } };
const headers = () => ({ 'Content-Type': 'application/json', ...(getOwnKey() ? { 'X-User-Key': getOwnKey() } : {}) });

async function readSSE(url, body, signal, onEvent) {
  const res = await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal });
  if (!res.ok) { const e = new Error((await res.json().catch(() => ({}))).error || `خطا ${res.status}`); e.limited = res.status === 429; throw e; }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (!chunk.startsWith('data:')) continue;
      const ev = JSON.parse(chunk.slice(5));
      if (ev.type === 'error') throw new Error(ev.message);
      onEvent(ev);
    }
  }
}

export const getHealth = () => fetch('/api/health').then((r) => r.json());

export async function parseCv(file, uiLang = 'fa') {
  const dataBase64 = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(new Error('فایل خوانده نشد.'));
    fr.readAsDataURL(file);
  });
  const res = await fetch('/api/cv/parse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileName: file.name, dataBase64, uiLang }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'فایل خوانده نشد.');
  return data;
}

export function findJobs(input, on, signal) {
  return readSSE('/api/agents/find', input, signal, (ev) => {
    if (ev.type === 'log') on.log(ev.agent, ev.message);
    if (ev.type === 'keywords') on.keywords(ev.keywords, ev.summary);
    if (ev.type === 'jobs') on.jobs(ev.jobs);
  });
}

export async function writeCv(input, onToken, signal) {
  let out = null;
  await readSSE('/api/agents/cv', input, signal, (ev) => {
    if (ev.type === 'token') onToken(ev.text);
    if (ev.type === 'done') out = { cv: ev.cv, notes: ev.notes || [] };
  });
  return out;
}

export async function writeLetter(input, onToken, signal) {
  let out = null;
  await readSSE('/api/agents/letter', input, signal, (ev) => {
    if (ev.type === 'token') onToken(ev.text);
    if (ev.type === 'done') out = { letter: ev.letter };
  });
  return out;
}

export async function interviewTurn(input) {
  const res = await fetch('/api/agents/interview', { method: 'POST', headers: headers(), body: JSON.stringify(input) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'مصاحبه‌گر جواب نداد.'); e.limited = res.status === 429; throw e; }
  return data;
}
