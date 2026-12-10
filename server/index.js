import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Always read .env from the project folder, wherever the command is started from.
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = path.join(ROOT, '.env');
const envFound = fs.existsSync(ENV_FILE);
dotenv.config({ path: ENV_FILE, override: true });

const { streamChat, jsonChat, isMock, mockStream, userKey } = await import('./llm.js');
const { searchJobs, useFixtures, COUNTRIES, SOURCES } = await import('./jobs.js');
const P = await import('./prompts.js');
const M = await import('./mock.js');

if (isMock()) useFixtures(true);

const app = express();
app.set('trust proxy', true); // behind Vercel / Render proxies: use the visitor's real IP
app.use(express.json({ limit: '12mb' }));

// ---------------------------------------------------------------- fair use on a shared key
// Each visitor gets a few runs per hour on the shared key. Anyone who pastes their own free
// Gemini key skips the limit (their key is used only for their own requests, never stored).
const LIMITS = {
  find: Number(process.env.LIMIT_FIND || 4),
  cv: Number(process.env.LIMIT_DOCS || 12),
  letter: Number(process.env.LIMIT_DOCS || 12),
  interview: Number(process.env.LIMIT_INTERVIEW || 40),
};
const hits = new Map(); // `${ip}:${bucket}` → [timestamps]
setInterval(() => { const cut = Date.now() - 3600e3; for (const [k, v] of hits) { const f = v.filter((t) => t > cut); f.length ? hits.set(k, f) : hits.delete(k); } }, 600e3).unref();
const KEY_RE = /^[A-Za-z0-9._\-]{20,200}$/;

app.use('/api/agents/:agent', (req, res, next) => {
  const own = String(req.get('x-user-key') || '').trim();
  if (own) {
    if (!KEY_RE.test(own)) return res.status(400).json({ error: req.body?.uiLang === 'en' ? 'That API key does not look valid.' : 'ای کلید API درست معلوم نمیشه.' });
    return userKey.run(own, next);
  }
  const bucket = req.params.agent;
  const max = LIMITS[bucket];
  if (!max || isMock()) return next();
  const k = `${req.ip}:${bucket}`, now = Date.now();
  const list = (hits.get(k) || []).filter((t) => t > now - 3600e3);
  if (list.length >= max) {
    const mins = Math.ceil((list[0] + 3600e3 - now) / 60e3);
    const en = req.body?.uiLang === 'en';
    return res.status(429).json({
      limited: true,
      error: en
        ? `You reached the free limit for this hour. Try again in ${mins} min — or paste your own free Gemini key (top right) to continue without limits.`
        : `سقف استفادهٔ رایگان ای ساعت پر شد. ${faNum(mins)} دقیقه بعد دوباره امتحان کو — یا کلید رایگان Gemini خود ره (بالا) بانداز تا بدون محدودیت ادامه بتی.`,
    });
  }
  list.push(now); hits.set(k, list);
  next();
});

// ---------------------------------------------------------------- helpers
function sse(res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const ac = new AbortController();
  res.on('close', () => ac.abort());
  return { signal: ac.signal, send: (type, data = {}) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`); } };
}
const str = (v, n) => String(v ?? '').slice(0, n);
const lang = (v) => (v === 'de' ? 'de' : 'en');
function readJob(j) {
  if (!j || typeof j !== 'object') return null;
  return {
    id: str(j.id, 200), title: str(j.title, 200), company: str(j.company, 120), location: str(j.location, 200),
    type: str(j.type, 60), tags: Array.isArray(j.tags) ? j.tags.slice(0, 8).map((t) => str(t, 40)) : [], excerpt: str(j.excerpt, 2000),
  };
}
// Safety net for Dari lines from the model: Pashto letters → Persian, common Iranian forms → Afghan.
const DARI_FIX = [[/ي/g, 'ی'], [/ك/g, 'ک'], [/ګ/g, 'گ'], [/ړ/g, 'ر'], [/ټ/g, 'ت'], [/ښ/g, 'ش'], [/ډ/g, 'د'], [/ځ/g, 'ز'], [/ڼ/g, 'ن'],
  [/می[\u200c ]?تونی/g, 'میتانی'], [/می[\u200c ]?توانی/g, 'میتانی'], [/(^|\s)ولیکن(\s|$)/g, '$1مگم$2'], [/(^|\s)مگر(\s)/g, '$1مگم$2'], [/(^|\s)اما(\s)/g, '$1مگم$2'], [/(^|\s)ولی(\s)/g, '$1مگم$2'],
  [/(^|\s)را(\s|$)/g, '$1ره$2'], [/(^|\s)الان(\s|$)/g, '$1حالی$2'], [/(^|\s)حالا(\s|$)/g, '$1حالی$2'], [/(^|\s)است([.،؛!]|\s|$)/g, '$1اس$2']];
const fixFa = (t) => DARI_FIX.reduce((s, [re, to]) => s.replace(re, to), String(t || '')).trim();

const MSG = {
  fa: {
    reading: 'سی‌وی ره میخوانم…', kw: (k) => `کلمات جستجو: ${k}`,
    onsiteOnly: 'کار حضوری فعلاً فقط برای آلمان و اروپا پیدا میشه. ده ای کشور کار آنلاین ره امتحان کو.',
    src: (n, c) => `جستجو ده ${n}… ${faNum(c)} کار پیدا شد`, srcFail: (n) => `${n} جواب نداد`,
    found: (a, o, c) => `${faNum(a)} کار پیدا شد؛ ${faNum(o)} تایش از ${c} قابل قبول اس`,
    none: 'هیچ کار مناسبی پیدا نشد. نوع کار یا کلمه‌ها ره تغییر بتی.', compare: 'هر کار ره کتی سی‌وی تو مقایسه میکنم…',
    picked: (n) => `${faNum(n)} کار بهترین ره برت انتخاب کدم`, noScore: 'امتیاز دقیق ساخته نشد؛ آگهی ره خودت ببین.',
    needCv: 'سی‌وی یا نوع کار ره بنویس.', needJob: 'سی‌وی و کار لازم اس.',
    quota: 'سقف استفادهٔ رایگان AI پر شده. یک دقیقه صبر کو و دوباره امتحان کو.', badKey: 'کلید API درست نیس. فایل .env ره چک کو.', badOwnKey: 'کلیدی که انداختی کار نمیکنه. دوباره از aistudio.google.com کاپی کو.', ownQuota: 'سقف رایگان کلید خودت پر شده. یک دقیقه صبر کو.', other: 'یک مشکل پیش آمد: ',
  },
  en: {
    reading: 'Reading your CV…', kw: (k) => `Search terms: ${k}`,
    onsiteOnly: 'On-site jobs are only available for Germany and Europe for now. Try remote jobs for this country.',
    src: (n, c) => `Searching ${n}… found ${c} jobs`, srcFail: (n) => `${n} did not respond`,
    found: (a, o, c) => `Found ${a} jobs; ${o} are open to people in ${c}`,
    none: 'No matching jobs found. Try other words or another work type.', compare: 'Comparing every job with your CV…',
    picked: (n) => `Picked the best ${n} jobs for you`, noScore: 'Could not score precisely; check the listing yourself.',
    needCv: 'Add your CV or the kind of job you want.', needJob: 'A CV and a job are required.',
    quota: 'The free AI limit was reached. Wait a minute and try again.', badKey: 'The API key is not valid. Check your .env file.', badOwnKey: 'The key you pasted does not work. Copy it again from aistudio.google.com.', ownQuota: 'Your own key reached its free limit. Wait a minute.', other: 'Something went wrong: ',
  },
};
const COUNTRY_EN_NAME = (cc) => COUNTRIES[cc]?.en || 'your country';
const uiOf = (b) => (b?.uiLang === 'en' ? 'en' : 'fa');

const faNum = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const friendly = (e, ui = 'fa') => {
  const m = String(e?.message || e), t = MSG[ui];
  if (/429|quota|rate/i.test(m)) return userKey.getStore() ? t.ownQuota : t.quota;
  if (/401|403|API key|permission/i.test(m)) return userKey.getStore() ? t.badOwnKey : t.badKey;
  return t.other + m.slice(0, 160);
};

// ---------------------------------------------------------------- routes
app.get('/api/health', (_req, res) => {
  res.json({
    mode: isMock() ? 'demo' : 'live',
    model: isMock() ? null : process.env.LLM_MODEL || 'gpt-4o-mini',
    sources: SOURCES,
    limits: process.env.LLM_API_KEY ? LIMITS : null,
    countries: Object.entries(COUNTRIES).map(([code, c]) => ({ code, name: c.fa })),
  });
});

// CV upload → plain text (PDF, DOCX, TXT)
app.post('/api/cv/parse', async (req, res) => {
  const en = req.body?.uiLang === 'en';
  try {
    const name = str(req.body?.fileName, 200).toLowerCase();
    const buf = Buffer.from(String(req.body?.dataBase64 || ''), 'base64');
    if (!buf.length) return res.status(400).json({ error: en ? 'The file is empty.' : 'فایل خالی اس.' });
    let text = '';
    if (name.endsWith('.pdf')) {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      text = (await extractText(pdf, { mergePages: true })).text;
    } else if (name.endsWith('.docx')) {
      const mammoth = (await import('mammoth')).default;
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (name.endsWith('.txt') || name.endsWith('.md')) {
      text = buf.toString('utf8');
    } else {
      return res.status(400).json({ error: en ? 'Only PDF, DOCX or TXT files are accepted.' : 'فقط PDF، DOCX یا TXT قبول میشه.' });
    }
    text = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < 40) return res.status(422).json({ error: en ? 'No text could be read from this file (it may be a scanned image). Copy the CV text and paste it instead.' : 'از ای فایل متن خوانده نشد (شاید عکس اس). متن سی‌وی ره کاپی کو و بچسپان.' });
    res.json({ text: text.slice(0, 20000) });
  } catch (e) {
    res.status(500).json({ error: (en ? 'Could not read the file: ' : 'فایل خوانده نشد: ') + e.message });
  }
});

// Agent 1 — find + rank jobs (SSE)
app.post('/api/agents/find', async (req, res) => {
  const cvText = str(req.body?.cvText, 20000);
  const role = str(req.body?.role, 200);
  const country = COUNTRIES[req.body?.country] ? req.body.country : 'XX';
  const workType = req.body?.workType === 'onsite' ? 'onsite' : 'remote';
  const ui = uiOf(req.body), t = MSG[ui], fix = ui === 'fa' ? fixFa : (x) => String(x || '').trim();
  if (!cvText.trim() && !role.trim()) return res.status(400).json({ error: t.needCv });

  const { signal, send } = sse(res);
  const log = (message, agent = 1) => send('log', { agent, message });
  try {
    log(t.reading);
    const kw = isMock()
      ? M.mockKeywords(role, ui)
      : await jsonChat(P.keywordsPrompt({ cvText, role, countryName: COUNTRY_EN_NAME(country), workType, ui }), { signal, maxTokens: 400 });
    const keywords = (kw?.keywords || []).filter(Boolean).slice(0, 3);
    if (!keywords.length) keywords.push(role || 'developer');
    send('keywords', { keywords, summary: fix(kw?.summary) });
    log(t.kw(keywords.join(' · ')));

    if (workType === 'onsite' && !['DE', 'AT', 'NL', 'FR', 'GB', 'SE', 'XX'].includes(country)) {
      log(t.onsiteOnly);
    }

    const { all, open } = await searchJobs({ keywords, country, workType }, {
      signal,
      onSource: (name, r) => log(r.ok ? t.src(name, r.count) : t.srcFail(name)),
    });
    log(t.found(all, open.length, ui === 'fa' ? COUNTRIES[country].fa : COUNTRY_EN_NAME(country)));

    if (!open.length) {
      send('jobs', { jobs: [] });
      log(t.none);
      return send('done');
    }

    log(t.compare);
    const pool = open.slice(0, 40);
    const ranked = isMock()
      ? M.mockRank(pool, keywords, ui)
      : (await jsonChat(P.rankPrompt({ cvText, role, jobs: pool, ui }), { signal, maxTokens: 1500 }))?.ranked || [];
    const byId = Object.fromEntries(pool.map((j) => [j.id, j]));
    let jobs = ranked
      .filter((r) => byId[r.id])
      .map((r) => ({ ...byId[r.id], score: Math.max(0, Math.min(100, Math.round(Number(r.score) || 0))), why: fix(str(r.why, 220)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    if (!jobs.length) jobs = pool.slice(0, 6).map((j) => ({ ...j, score: 40, why: t.noScore }));
    jobs = jobs.map(({ tz, remote, allowed, ...j }) => j);
    send('jobs', { jobs });
    log(t.picked(jobs.length));
    send('done');
  } catch (e) {
    if (!signal.aborted) send('error', { message: friendly(e, ui) });
  } finally { res.end(); }
});

// Agent 2 — CV writer (SSE)
app.post('/api/agents/cv', async (req, res) => {
  const cvText = str(req.body?.cvText, 20000), job = readJob(req.body?.job), language = lang(req.body?.language);
  const ui = uiOf(req.body), fix = ui === 'fa' ? fixFa : (x) => String(x || '').trim();
  if (!cvText.trim() || !job) return res.status(400).json({ error: MSG[ui].needJob });
  const { signal, send } = sse(res);
  try {
    const onToken = (t) => send('token', { text: t });
    const full = isMock()
      ? await mockStream(M.mockCv(job, language, ui), onToken, { signal })
      : await streamChat(P.cvPrompt({ cvText, job, language, ui }), onToken, { signal, maxTokens: 2000 });
    const [cv, notesRaw = ''] = full.split('===NOTES===');
    const notes = notesRaw.split('\n').map((l) => fix(l.replace(/^\s*[-•*]\s*/, ''))).filter(Boolean).slice(0, 6);
    send('done', { cv: cv.trim(), notes });
  } catch (e) {
    if (!signal.aborted) send('error', { message: friendly(e, ui) });
  } finally { res.end(); }
});

// Agent 3 — cover letter (SSE)
app.post('/api/agents/letter', async (req, res) => {
  const cvText = str(req.body?.cvText, 20000), job = readJob(req.body?.job), language = lang(req.body?.language);
  const ui = uiOf(req.body);
  if (!cvText.trim() || !job) return res.status(400).json({ error: MSG[ui].needJob });
  const { signal, send } = sse(res);
  try {
    const onToken = (t) => send('token', { text: t });
    const letter = isMock()
      ? await mockStream(M.mockLetter(job, language), onToken, { signal })
      : await streamChat(P.letterPrompt({ cvText, job, language }), onToken, { signal, maxTokens: 900 });
    send('done', { letter: letter.trim() });
  } catch (e) {
    if (!signal.aborted) send('error', { message: friendly(e, ui) });
  } finally { res.end(); }
});

// Agent 4 — interviewer (one JSON turn per call)
app.post('/api/agents/interview', async (req, res) => {
  const cvText = str(req.body?.cvText, 20000), job = readJob(req.body?.job), language = lang(req.body?.language);
  const ui = uiOf(req.body), dari = ui === 'fa' ? fixFa : (x) => String(x || '').trim();
  if (!job) return res.status(400).json({ error: MSG[ui].needJob });
  const history = (Array.isArray(req.body?.history) ? req.body.history : []).slice(0, P.INTERVIEW_QUESTIONS).map((h) => ({
    question: str(h?.question, 800), answer: str(h?.answer, 2000), score: h?.score ?? null,
  }));
  const answer = req.body?.answer == null ? null : str(req.body.answer, 2000);
  try {
    let out = isMock()
      ? M.mockInterview(job, history, answer, ui)
      : await jsonChat(P.interviewPrompt({ cvText, job, language, history, answer, ui }), { maxTokens: 700 });
    if (!out) throw new Error('empty answer from model');
    const clamp = (n, hi) => (n == null || Number.isNaN(Number(n)) ? undefined : Math.max(0, Math.min(hi, Math.round(Number(n)))));
    out = {
      score: clamp(out.score, 10), tipDari: out.tipDari ? dari(str(out.tipDari, 300)) : undefined,
      nextQuestion: out.nextQuestion ? str(out.nextQuestion, 800) : undefined, done: !!out.done,
      final: out.final ? { score: clamp(out.final.score, 100) ?? 0, strengths: (out.final.strengths || []).slice(0, 4).map((s) => dari(str(s, 200))), improve: (out.final.improve || []).slice(0, 4).map((s) => dari(str(s, 200))) } : undefined,
    };
    if (!out.done && !out.nextQuestion) throw new Error('no next question');
    res.json(out);
  } catch (e) {
    res.status(502).json({ error: friendly(e, ui) });
  }
});

// Serve the built UI
const dist = path.join(ROOT, 'dist');
app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html'), (err) => err && res.status(404).send('Run `npm run build` first.')));

export default app;

// On Vercel the app runs as a serverless function (api/index.js) — no listen() there.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 8787);
  const server = app.listen(port, () => {
    console.log(`\n  کاریاب AI  →  http://localhost:${port}`);
    if (!isMock()) console.log(`  ✅ LIVE — model: ${process.env.LLM_MODEL || 'gpt-4o-mini'}\n`);
    else console.log(`  ⚠️  DEMO MODE — ${process.argv.includes('--mock') ? 'sample answers' : envFound ? '.env has no LLM_API_KEY' : 'no .env file'}\n`);
  });
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`\n  ❌ Port ${port} is already used — an old copy is still running. Close that window first.\n`);
      process.exit(1);
    }
    throw e;
  });
}
