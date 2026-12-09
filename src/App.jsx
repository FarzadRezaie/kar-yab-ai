import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as api from './api.js';
import { T, COUNTRY_EN } from './i18n.js';
import { cvToPdf, letterToPdf } from './pdf.js';
import {
  Logo, GlyphRadar, GlyphDoc, GlyphLetter, GlyphDialog, IconUpload, IconPaste, IconArrow, IconExternal,
  IconCopy, IconDownload, IconEdit, IconCheck, IconFile, IconX, IconSend, IconRefresh, IconPin, IconShield, IconGithub, IconKey,
} from './icons.jsx';

const REPO_URL = 'https://github.com/FarzadRezaie/kar-yab-ai';

const GLYPHS = [GlyphRadar, GlyphDoc, GlyphLetter, GlyphDialog];
const COUNTRY_CODES = ['AF', 'PK', 'IR', 'TR', 'DE', 'AT', 'NL', 'SE', 'FR', 'GB', 'US', 'CA', 'AU', 'XX'];
const COUNTRY_FA = { AF: 'افغانستان', PK: 'پاکستان', IR: 'ایران', TR: 'ترکیه', DE: 'آلمان', AT: 'اتریش', NL: 'هالند', SE: 'سویدن', FR: 'فرانسه', GB: 'انگلستان', US: 'امریکا', CA: 'کانادا', AU: 'استرالیا', XX: 'دیگه' };
const SOURCES = ['Remotive', 'Himalayas', 'Jobicy', 'RemoteOK', 'Arbeitnow'];
const QN = 5;

const faDigits = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const now = () => new Date().toLocaleTimeString('en-GB', { hour12: false });
const scoreTone = (s) => (s >= 75 ? 'good' : s >= 55 ? 'ok' : 'low');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'job';
const loadUi = () => { try { return localStorage.getItem('karyab-ui') === 'en' ? 'en' : 'fa'; } catch { return 'fa'; } };

/** Tiny markdown → React (headings, bullets, bold). Works on partial streamed text. */
function Markdown({ text }) {
  const bold = (s, k) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={`${k}-${i}`}>{p.slice(2, -2)}</strong> : p));
  const out = [];
  let list = [];
  const flush = (k) => { if (list.length) { out.push(<ul key={`ul${k}`}>{list}</ul>); list = []; } };
  String(text).split('\n').forEach((raw, i) => {
    const l = raw.trimEnd();
    if (/^\s*[-*•]\s+/.test(l)) { list.push(<li key={i}>{bold(l.replace(/^\s*[-*•]\s+/, ''), i)}</li>); return; }
    flush(i);
    if (l.startsWith('# ')) out.push(<h1 key={i}>{bold(l.slice(2), i)}</h1>);
    else if (l.startsWith('## ')) out.push(<h2 key={i}>{bold(l.slice(3), i)}</h2>);
    else if (l.startsWith('### ')) out.push(<h3 key={i}>{bold(l.slice(4), i)}</h3>);
    else if (l.trim()) out.push(<p key={i}>{bold(l, i)}</p>);
  });
  flush('end');
  return <>{out}</>;
}

function ScoreRing({ score, size = 52 }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r;
  return (
    <div className={`ring ${scoreTone(score)}`} style={{ width: size, height: size }} aria-label={`${score}%`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} className="track" />
        <circle cx={size / 2} cy={size / 2} r={r} className="bar" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span dir="ltr">{score}<small>%</small></span>
    </div>
  );
}

function Seg({ value, options, onChange, small }) {
  return (
    <div className={`seg ${small ? 'sm' : ''}`} role="tablist">
      {options.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} type="button">{label}</button>
      ))}
    </div>
  );
}

export default function App() {
  const [ui, setUi] = useState(loadUi);
  const t = T[ui];
  const n = (x) => (ui === 'fa' ? faDigits(x) : String(x));
  useEffect(() => {
    document.documentElement.dir = ui === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = ui === 'fa' ? 'fa-AF' : 'en';
    document.title = ui === 'fa' ? 'کاریاب AI' : 'Karyab AI — 4 AI agents that find you a job';
    try { localStorage.setItem('karyab-ui', ui); } catch { /* private mode */ }
  }, [ui]);

  const [health, setHealth] = useState(null);
  const [stage, setStage] = useState('setup');

  const [cvText, setCvText] = useState('');
  const [cvFile, setCvFile] = useState(null);
  const [cvMode, setCvMode] = useState('file');
  const [parsing, setParsing] = useState(false);
  const [role, setRole] = useState('');
  const [country, setCountry] = useState('AF');
  const [workType, setWorkType] = useState('remote');
  const [formErr, setFormErr] = useState('');
  const [drag, setDrag] = useState(false);

  const [log, setLog] = useState([]);
  const [summary, setSummary] = useState('');
  const [keywords, setKeywords] = useState([]);
  const [jobs, setJobs] = useState(null);
  const [finding, setFinding] = useState(false);
  const [tab, setTab] = useState('jobs');
  const [sel, setSel] = useState(null);
  const [lang, setLang] = useState('en');
  const [docs, setDocs] = useState({});
  const [iv, setIv] = useState(null);
  const [ivInput, setIvInput] = useState('');
  const [ivBusy, setIvBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [ownKey, setOwnKeyState] = useState(api.getOwnKey);
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [editing, setEditing] = useState(null); // { key, value } while the user edits a CV / letter
  const abort = useRef({});
  const logBox = useRef(null);
  const chatEnd = useRef(null);

  useEffect(() => { api.getHealth().then(setHealth).catch(() => setHealth({ mode: 'offline' })); }, []);
  useEffect(() => { if (logBox.current) logBox.current.scrollTop = logBox.current.scrollHeight; }, [log]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [iv, ivBusy]);

  const countryName = (c) => (ui === 'fa' ? COUNTRY_FA[c] : COUNTRY_EN[c]);
  const relDate = (iso) => {
    if (!iso) return '';
    const d = Math.round((Date.now() - new Date(iso).getTime()) / 864e5);
    return d <= 0 ? t.today : d === 1 ? t.yesterday : t.daysAgo(n(d));
  };
  const addLog = (agent, msg) => setLog((l) => [...l, { t: now(), agent, msg }]);
  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 1800); };
  const key = (kind, job = sel, l = lang) => `${kind}:${job?.id}:${l}:${ui}`;
  const cvDoc = docs[key('cv')];
  const letterDoc = docs[key('letter')];

  const status = useMemo(() => {
    const busy = (kind) => Object.entries(docs).some(([k, d]) => k.startsWith(kind) && d.busy);
    const has = (kind) => Object.entries(docs).some(([k, d]) => k.startsWith(kind) && d.text && !d.busy);
    return [
      finding ? 'busy' : jobs ? 'done' : 'idle',
      busy('cv') ? 'busy' : has('cv') ? 'done' : 'idle',
      busy('letter') ? 'busy' : has('letter') ? 'done' : 'idle',
      ivBusy ? 'busy' : iv?.final ? 'done' : iv ? 'live' : 'idle',
    ];
  }, [finding, jobs, docs, iv, ivBusy]);

  // ---------------------------------------------------------- setup
  async function onFile(file) {
    if (!file) return;
    setFormErr('');
    if (file.size > 8 * 1024 * 1024) return setFormErr(t.errSize);
    setParsing(true);
    try {
      const { text } = await api.parseCv(file, ui);
      setCvFile({ name: file.name });
      setCvText(text);
    } catch (e) {
      setFormErr(e.message);
    } finally { setParsing(false); }
  }

  async function start() {
    if (!cvText.trim()) return setFormErr(t.errCv);
    if (!role.trim()) return setFormErr(t.errRole);
    setFormErr('');
    setStage('work'); setTab('jobs'); setJobs(null); setSel(null); setDocs({}); setIv(null); setSummary(''); setKeywords([]);
    setLog([{ t: now(), agent: 0, msg: t.started }]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setFinding(true);
    abort.current.find?.abort();
    const ac = new AbortController(); abort.current.find = ac;
    try {
      await api.findJobs({ cvText, role, country, workType, uiLang: ui }, {
        log: (a, m) => addLog(a, m),
        keywords: (k, s) => { setKeywords(k); setSummary(s); },
        jobs: (list) => setJobs(list),
      }, ac.signal);
    } catch (e) {
      if (e.name !== 'AbortError') { addLog(1, e.message); setJobs((j) => j || []); if (e.limited) setKeyOpen(true); }
    } finally { setFinding(false); }
  }

  function reset() {
    Object.values(abort.current).forEach((a) => a?.abort?.());
    setStage('setup'); setFinding(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------------------------------------------------------- agents 2 & 3
  async function generate(kind, job = sel, l = lang) {
    const k = key(kind, job, l);
    if (docs[k]?.busy) return;
    abort.current[k]?.abort();
    const ac = new AbortController(); abort.current[k] = ac;
    setDocs((d) => ({ ...d, [k]: { text: '', notes: [], busy: true } }));
    const agent = kind === 'cv' ? 2 : 3;
    addLog(agent, kind === 'cv' ? t.logCv(job.company) : t.logLetter(job.company));
    const onToken = (tok) => setDocs((d) => ({ ...d, [k]: { ...d[k], text: (d[k]?.text || '') + tok } }));
    try {
      const input = { cvText, job, language: l, uiLang: ui };
      const out = kind === 'cv' ? await api.writeCv(input, onToken, ac.signal) : await api.writeLetter(input, onToken, ac.signal);
      setDocs((d) => ({ ...d, [k]: { text: kind === 'cv' ? out?.cv : out?.letter, notes: out?.notes || [], busy: false } }));
      addLog(agent, kind === 'cv' ? t.logCvDone : t.logLetterDone);
    } catch (e) {
      if (e.name === 'AbortError') return;
      setDocs((d) => ({ ...d, [k]: { ...d[k], busy: false, error: e.message } }));
      addLog(agent, e.message);
      if (e.limited) setKeyOpen(true);
    }
  }

  function openJob(job, which) {
    const changed = sel?.id !== job.id;
    if (changed) { setIv(null); setIvInput(''); }
    setSel(job);
    setTab(which);
    if ((which === 'cv' || which === 'letter') && !docs[key(which, job, lang)]?.text) generate(which, job, lang);
    if (which === 'interview' && (changed || !iv)) startInterview(job);
    const top = document.querySelector('.ws-main')?.getBoundingClientRect().top;
    if (top != null) window.scrollTo({ top: window.scrollY + top - 80, behavior: 'smooth' });
  }

  const openTab = (id) => { setEditing(null); setTab(id); };

  // Start button inside the CV / Letter / Interview tabs
  function startAgent(kind, job, l) {
    if (!job) return;
    if (sel?.id !== job.id) { setIv(null); setIvInput(''); }
    setSel(job);
    setLang(l);
    if (kind === 'interview') startInterview(job, l);
    else generate(kind, job, l);
  }

  function switchLang(l) {
    setLang(l);
    if ((tab === 'cv' || tab === 'letter') && sel && !docs[key(tab, sel, l)]?.text) generate(tab, sel, l);
  }

  // ---------------------------------------------------------- agent 4
  async function startInterview(job = sel, l = lang) {
    setIv({ items: [], current: null, final: null, error: '' });
    setIvBusy(true);
    addLog(4, t.logIv(job.title));
    try {
      const r = await api.interviewTurn({ cvText, job, language: l, uiLang: ui, history: [] });
      setIv({ items: [], current: r.nextQuestion, final: null, error: '' });
    } catch (e) {
      setIv({ items: [], current: null, final: null, error: e.message });
    } finally { setIvBusy(false); }
  }

  async function sendAnswer() {
    const answer = ivInput.trim();
    if (!answer || ivBusy || !iv?.current) return;
    const question = iv.current;
    const history = iv.items.map(({ question: q, answer: a, score }) => ({ question: q, answer: a, score }));
    setIv((s) => ({ ...s, items: [...s.items, { question, answer }], current: null, error: '' }));
    setIvInput('');
    setIvBusy(true);
    try {
      const r = await api.interviewTurn({ cvText, job: sel, language: lang, uiLang: ui, history, answer });
      setIv((s) => {
        const items = s.items.map((it, i) => (i === s.items.length - 1 ? { ...it, score: r.score, tip: r.tipDari } : it));
        return { ...s, items, current: r.done ? null : r.nextQuestion, final: r.done ? r.final : null };
      });
      if (r.done) addLog(4, t.logIvDone(n(r.final?.score ?? 0)));
    } catch (e) {
      setIv((s) => ({ ...s, items: s.items.slice(0, -1), current: question, error: e.message }));
      setIvInput(answer);
    } finally { setIvBusy(false); }
  }

  // ---------------------------------------------------------- pieces
  const live = health?.mode === 'live';
  const Header = (
    <header className="top">
      <div className="wrap top-in">
        <button className="brand" onClick={reset} aria-label="Karyab AI">
          <Logo />
          <span className="brand-name">{t.brand}</span>
          <span className="brand-ai">AI</span>
        </button>
        <div className="top-actions">
          {health && (
            <span className={`mode ${live ? 'live' : 'demo'}`}>
              <i /><span className="mode-t">{live ? <>{t.live} <b dir="ltr">{health.model}</b></> : health.mode === 'offline' ? t.offline : t.demo}</span>
            </span>
          )}
          <div className="keywrap">
            <button className={`keybtn ${ownKey ? 'on' : ''}`} onClick={() => { setKeyDraft(ownKey); setKeyOpen((o) => !o); }} title={ownKey ? t.key.own : t.key.title}>
              <IconKey size={15} /><span>{ownKey ? t.key.own : t.key.btn}</span>
            </button>
            {keyOpen && (
              <div className="keypop" role="dialog" aria-label={t.key.title}>
                <h4>{t.key.title}</h4>
                <p>{t.key.desc}</p>
                <p className="muted small">{t.key.how} <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" dir="ltr">aistudio.google.com/apikey</a></p>
                <input dir="ltr" type="password" autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value.trim())} placeholder={t.key.ph} />
                <div className="keypop-actions">
                  <button className="btn primary sm" disabled={!keyDraft} onClick={() => { api.setOwnKey(keyDraft); setOwnKeyState(keyDraft); setKeyOpen(false); flash(t.saved); }}>{t.key.save}</button>
                  {ownKey && <button className="btn ghost sm" onClick={() => { api.setOwnKey(''); setOwnKeyState(''); setKeyDraft(''); setKeyOpen(false); }}>{t.key.remove}</button>}
                  <button className="btn ghost sm" onClick={() => setKeyOpen(false)}>{t.key.close}</button>
                </div>
                <p className="hint">{t.key.note}</p>
              </div>
            )}
          </div>
          <div className="langsw" role="group" aria-label="Language">
            <button className={ui === 'fa' ? 'on' : ''} onClick={() => setUi('fa')} lang="fa">دری</button>
            <button className={ui === 'en' ? 'on' : ''} onClick={() => setUi('en')} lang="en">EN</button>
          </div>
          <a className="ghost-link" href={REPO_URL} target="_blank" rel="noreferrer"><IconGithub size={16} /><span>{t.source}</span></a>
        </div>
      </div>
    </header>
  );

  const Team = (
    <section className="card team">
      <div className="card-head">
        <div>
          <div className="eyebrow">{t.team}</div>
          <h3>{t.teamTitle}</h3>
        </div>
        <span className="count" dir="ltr">04</span>
      </div>
      <div className="agents">
        {t.agents.map(([name, desc], i) => {
          const G = GLYPHS[i], st = status[i];
          return (
            <div key={i} className={`agent ${st}`}>
              <div className="glyph"><G size={20} /></div>
              <div className="meta">
                <div className="name">{name}</div>
                {stage === 'setup' && <div className="role">{desc}</div>}
              </div>
              <span className={`pill ${st}`}>{st === 'done' ? <IconCheck size={12} /> : <i />}{t.status[st]}</span>
            </div>
          );
        })}
      </div>
      {stage === 'setup' && <p className="team-foot">{t.teamFoot}</p>}
    </section>
  );

  // ---------------------------------------------------------- SETUP
  if (stage === 'setup') {
    return (
      <div className={`app ui-${ui}`}>
        {Header}
        <main className="wrap">
          <section className="hero">
            <div className="eyebrow line">{t.eyebrow}</div>
            <h1>{t.h1a[0]}<span dir="ltr" className="lat">{t.h1a[1]}</span>{t.h1a[2]}<br /><span className="accent">{t.h1b}</span></h1>
            <p className="lead">{t.lead}</p>
            <dl className="stats">
              {t.stats.map(([v, l]) => <div key={l}><dt dir="ltr">{v}</dt><dd>{l}</dd></div>)}
            </dl>
            <div className="sources">
              <span className="muted">{t.liveSources}</span>
              {(health?.sources || SOURCES).map((s) => <span key={s} className="chip" dir="ltr">{s}</span>)}
            </div>
          </section>

          <div className="setup-grid">
            <section className="card setup">
              <div className="card-head">
                <div>
                  <div className="eyebrow">{t.step}</div>
                  <h3>{t.startTitle}</h3>
                </div>
                <span className="count" dir="ltr">01 / 02</span>
              </div>

              <div className="field">
                <div className="label-row">
                  <label>{t.cv}</label>
                  <button className="link-btn" type="button" onClick={() => setCvMode(cvMode === 'file' ? 'text' : 'file')}>
                    {cvMode === 'file' ? <><IconPaste size={14} />{t.pasteText}</> : <><IconUpload size={14} />{t.uploadFile}</>}
                  </button>
                </div>

                {cvMode === 'file' ? (
                  cvFile ? (
                    <div className="file-chip">
                      <div className="file-ic"><IconFile size={18} /></div>
                      <div className="file-meta">
                        <b dir="ltr">{cvFile.name}</b>
                        <span>{t.charsRead(n(cvText.length.toLocaleString('en')))}</span>
                      </div>
                      <button className="icon-btn" type="button" onClick={() => { setCvFile(null); setCvText(''); }} aria-label={t.remove}><IconX size={16} /></button>
                    </div>
                  ) : (
                    <label
                      className={`drop ${drag ? 'drag' : ''} ${parsing ? 'busy' : ''}`}
                      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]); }}
                    >
                      <input type="file" accept=".pdf,.docx,.txt" hidden onChange={(e) => onFile(e.target.files?.[0])} />
                      <div className="drop-ic"><IconUpload size={20} /></div>
                      <div>
                        <b>{parsing ? t.dropReading : t.dropTitle}</b>
                        <span>{t.dropSub} <span dir="ltr">PDF, DOCX</span></span>
                      </div>
                    </label>
                  )
                ) : (
                  <textarea className="cv-text" dir="auto" rows={7} value={cvText} onChange={(e) => setCvText(e.target.value)} placeholder={t.pastePh} />
                )}
                <p className="hint">{t.privacy}</p>
              </div>

              <div className="row2">
                <div className="field">
                  <label htmlFor="role">{t.roleQ}</label>
                  <input id="role" dir="auto" value={role} onChange={(e) => setRole(e.target.value)} placeholder={t.rolePh} />
                </div>
                <div className="field">
                  <label htmlFor="country">{t.countryQ}</label>
                  <div className="select">
                    <select id="country" value={country} onChange={(e) => setCountry(e.target.value)}>
                      {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="field">
                <label>{t.workType}</label>
                <Seg value={workType} onChange={setWorkType} options={[['remote', t.remote], ['onsite', t.onsite]]} />
                <p className="hint">{workType === 'remote' ? t.remoteHint : t.onsiteHint}</p>
              </div>

              {formErr && <div className="alert">{formErr}</div>}

              <div className="cta-row">
                <button className="btn primary lg" onClick={start} disabled={parsing}>
                  {t.startBtn} <IconArrow size={18} className="fwd" />
                </button>
                <span className="muted small"><i className="dot ok" />{t.free}</span>
              </div>
            </section>
            {Team}
          </div>
        </main>
        <Footer t={t} />
      </div>
    );
  }

  // ---------------------------------------------------------- WORKSPACE
  const docBar = (kind, doc) => {
    const k = key(kind);
    const isEditing = editing?.key === k;
    const off = !doc?.text || doc?.busy;
    const file = `${kind === 'cv' ? 'CV' : 'Cover-Letter'}-${slug(sel.company)}-${lang}.pdf`;
    const exportPdf = async () => {
      try {
        if (kind === 'cv') await cvToPdf(doc.text, file); else await letterToPdf(doc.text, file);
        flash(t.pdfDone);
      } catch (e) { flash(e.message); }
    };
    return (
      <div className="doc-bar">
        <div className="for">
          <span className="muted">{t.for}</span>
          <b dir="ltr">{sel.title}</b>
          <span className="muted">· <span dir="ltr">{sel.company}</span></span>
        </div>
        {isEditing ? (
          <div className="doc-actions">
            <button className="btn ghost sm" onClick={() => setEditing(null)}>{t.cancel}</button>
            <button className="btn primary sm" onClick={() => { setDocs((d) => ({ ...d, [k]: { ...d[k], text: editing.value } })); setEditing(null); flash(t.saved); }}><IconCheck size={15} />{t.save}</button>
          </div>
        ) : (
          <div className="doc-actions">
            <Seg small value={lang} onChange={switchLang} options={[['en', 'EN'], ['de', 'DE']]} />
            <button className="icon-btn" disabled={off} onClick={() => generate(kind)} title={t.regen}><IconRefresh size={16} /></button>
            <button className="btn ghost sm" disabled={off} onClick={() => setEditing({ key: k, value: kind === 'cv' ? doc.text.split('===NOTES===')[0].trim() : doc.text })}><IconEdit size={15} />{t.edit}</button>
            <button className="btn ghost sm" disabled={off} onClick={() => { navigator.clipboard?.writeText(doc.text); flash(t.copied); }}><IconCopy size={15} />{t.copy}</button>
            <button className="btn soft sm" disabled={off} onClick={exportPdf}><IconDownload size={15} />{t.download}</button>
          </div>
        )}
      </div>
    );
  };
  const editor = (kind) => (
    <div className="editor">
      <p className="hint">{t.editHint}</p>
      <textarea dir="ltr" spellCheck="true" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} rows={kind === 'cv' ? 28 : 18} />
    </div>
  );
  const noJob = (
    <div className="empty">
      <div className="empty-ic"><IconPin size={22} /></div>
      <b>{t.pickJob}</b>
      <span>{t.pickJobSub}</span>
      <button className="btn ghost sm" onClick={() => setTab('jobs')}>{t.seeJobs}</button>
    </div>
  );
  const answered = iv?.items?.length || 0;
  const startPanel = (kind) => (jobs?.length
    ? <StartPanel key={kind} kind={kind} t={t} jobs={jobs} sel={sel} lang={lang} onStart={startAgent} />
    : noJob);

  return (
    <div className={`app ui-${ui}`}>
      {Header}
      <main className="wrap workspace">
        <div className="ws-head">
          <div>
            <div className="eyebrow">{t.search}</div>
            <h2><span dir="auto">{role}</span> <span className="muted">· {countryName(country)} · {workType === 'remote' ? t.remote : t.onsite}</span></h2>
            {summary && <p className="summary">{summary}</p>}
            {keywords.length > 0 && <div className="kw">{keywords.map((k) => <span key={k} className="chip" dir="ltr">{k}</span>)}</div>}
          </div>
          <button className="btn ghost" onClick={reset}><IconRefresh size={16} />{t.newSearch}</button>
        </div>

        <div className="ws-grid">
          <aside className="ws-side">
            {Team}
            <section className="card logcard">
              <div className="card-head tight">
                <h4>{t.activity}</h4>
                {finding && <span className="live-dot"><i />LIVE</span>}
              </div>
              <div className="log" ref={logBox}>
                {log.map((l, i) => (
                  <div key={i} className="log-line">
                    <span className="t" dir="ltr">{l.t}</span>
                    <span className={`who a${l.agent}`}>[{l.agent ? t.agents[l.agent - 1][0] : t.system}]</span>
                    <span className="m">{l.msg}</span>
                  </div>
                ))}
              </div>
            </section>
          </aside>

          <section className="ws-main">
            <nav className="tabs">
              {[['jobs', `${t.tabs.jobs}${jobs ? ` (${n(jobs.length)})` : ''}`, GlyphRadar], ['cv', t.tabs.cv, GlyphDoc], ['letter', t.tabs.letter, GlyphLetter], ['interview', t.tabs.interview, GlyphDialog]].map(([id, label, G]) => (
                <button key={id} className={tab === id ? 'on' : ''} onClick={() => openTab(id)}><G size={16} />{label}</button>
              ))}
            </nav>

            {tab === 'jobs' && (
              <div className="jobs">
                {!jobs && (
                  <div className="skeletons">
                    {[0, 1, 2].map((i) => <div key={i} className="job skeleton"><div className="sk ring-sk" /><div className="sk-lines"><div className="sk w60" /><div className="sk w40" /><div className="sk w80" /></div></div>)}
                    <p className="muted center small">{t.searching}</p>
                  </div>
                )}
                {jobs && jobs.length === 0 && (
                  <div className="empty">
                    <div className="empty-ic"><GlyphRadar size={22} /></div>
                    <b>{t.noJobs}</b>
                    <span>{t.noJobsSub}</span>
                    <button className="btn ghost sm" onClick={reset}>{t.changeSearch}</button>
                  </div>
                )}
                {jobs?.map((j) => (
                  <article key={j.id} className={`job ${sel?.id === j.id ? 'sel' : ''}`}>
                    <ScoreRing score={j.score} />
                    <div className="job-body">
                      <div className="job-top">
                        <h4 dir="ltr">{j.title}</h4>
                        <span className="src" dir="ltr">{j.source}</span>
                      </div>
                      <div className="job-meta">
                        <span dir="ltr">{j.company}</span><span className="sep" />
                        <span dir="ltr">{j.location}</span>
                        {j.type && <><span className="sep" /><span dir="ltr">{j.type}</span></>}
                        {j.salary && <><span className="sep" /><span dir="ltr" className="salary">{j.salary}</span></>}
                        {j.date && <><span className="sep" /><span>{relDate(j.date)}</span></>}
                      </div>
                      <p className="why"><span className="why-k">{t.why}</span>{j.why}</p>
                      {j.tags?.length > 0 && <div className="tags">{j.tags.slice(0, 5).map((tag) => <span key={tag} dir="ltr">{tag}</span>)}</div>}
                      <div className="job-actions">
                        <button className="btn soft sm" onClick={() => openJob(j, 'cv')}><GlyphDoc size={15} />{t.makeCv}</button>
                        <button className="btn soft sm" onClick={() => openJob(j, 'letter')}><GlyphLetter size={15} />{t.writeLetter}</button>
                        <button className="btn soft sm" onClick={() => openJob(j, 'interview')}><GlyphDialog size={15} />{t.practice}</button>
                        <a className="btn ghost sm ext" href={j.url} target="_blank" rel="noreferrer">{t.viewOn} <span dir="ltr">{j.source}</span><IconExternal size={14} /></a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {tab === 'cv' && (!sel || !cvDoc ? startPanel('cv') : (
              <div className="doc-wrap">
                {docBar('cv', cvDoc)}
                {editing?.key === key('cv') ? editor('cv') : <div className="doc" dir="ltr">
                  {cvDoc?.text ? <Markdown text={cvDoc.text.split('===NOTES===')[0]} /> : cvDoc?.error ? null : <div className="doc-wait">Writing your CV…</div>}
                  {cvDoc?.busy && <span className="caret" />}
                </div>}
                {cvDoc?.error && <div className="alert">{cvDoc.error} <button className="link-btn" onClick={() => generate('cv')}>{t.retry}</button></div>}
                {cvDoc?.notes?.length > 0 && (
                  <div className="callout">
                    <h5>{t.changes}</h5>
                    <ul>{cvDoc.notes.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                )}
              </div>
            ))}

            {tab === 'letter' && (!sel || !letterDoc ? startPanel('letter') : (
              <div className="doc-wrap">
                {docBar('letter', letterDoc)}
                {editing?.key === key('letter') ? editor('letter') : <div className="doc letter" dir="ltr">
                  {letterDoc?.text ? letterDoc.text.split('\n').map((p, i) => (p.trim() ? <p key={i}>{p}</p> : <br key={i} />)) : letterDoc?.error ? null : <div className="doc-wait">Writing your cover letter…</div>}
                  {letterDoc?.busy && <span className="caret" />}
                </div>}
                {letterDoc?.error && <div className="alert">{letterDoc.error} <button className="link-btn" onClick={() => generate('letter')}>{t.retry}</button></div>}
              </div>
            ))}

            {tab === 'interview' && (!sel || !iv ? startPanel('interview') : (
              <div className="iv">
                <div className="doc-bar">
                  <div className="for"><span className="muted">{t.interviewFor}</span><b dir="ltr">{sel.title}</b><span className="muted">· <span dir="ltr">{sel.company}</span></span></div>
                  <div className="doc-actions">
                    <span className="progress-txt">{t.qOf(n(Math.min(answered + (iv?.final ? 0 : 1), QN)), n(QN))}</span>
                    <div className="progress"><i style={{ width: `${(Math.min(answered, QN) / QN) * 100}%` }} /></div>
                    <button className="icon-btn" onClick={() => startInterview()} title={t.restart} disabled={ivBusy}><IconRefresh size={16} /></button>
                  </div>
                </div>
                <div className="chat">
                  {iv?.items.map((it, i) => (
                    <React.Fragment key={i}>
                      <div className="msg them"><div className="who-s">{t.interviewer}</div><p dir="ltr">{it.question}</p></div>
                      <div className="msg me"><div className="who-s">{t.you}</div><p dir="auto">{it.answer}</p></div>
                      {it.score != null && (
                        <div className="feedback">
                          <span className={`score-chip ${it.score >= 7 ? 'good' : it.score >= 5 ? 'ok' : 'low'}`} dir="ltr">{it.score}/10</span>
                          <span>{it.tip}</span>
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                  {iv?.current && <div className="msg them"><div className="who-s">{t.interviewer}</div><p dir="ltr">{iv.current}</p></div>}
                  {ivBusy && <div className="msg them"><div className="who-s">{t.interviewer}</div><p className="typing-dots"><i /><i /><i /></p></div>}
                  {iv?.error && <div className="alert">{iv.error}</div>}
                  {iv?.final && (
                    <div className="final">
                      <div className="final-top">
                        <ScoreRing score={iv.final.score} size={72} />
                        <div><div className="eyebrow">{t.result}</div><h3>{t.overall(n(iv.final.score))}</h3></div>
                      </div>
                      <div className="final-cols">
                        <div><h5 className="good">{t.strengths}</h5><ul>{iv.final.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                        <div><h5 className="warn">{t.improve}</h5><ul>{iv.final.improve.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                      </div>
                      <button className="btn ghost sm" onClick={() => startInterview()}><IconRefresh size={15} />{t.again}</button>
                    </div>
                  )}
                  <div ref={chatEnd} />
                </div>
                {!iv?.final && (
                  <div className="composer">
                    <textarea dir="auto" rows={2} value={ivInput} disabled={!iv?.current || ivBusy}
                      placeholder={lang === 'de' ? 'Ihre Antwort…' : 'Type your answer in English…'}
                      onChange={(e) => setIvInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAnswer(); } }} />
                    <button className="btn primary" onClick={sendAnswer} disabled={!ivInput.trim() || ivBusy || !iv?.current}><IconSend size={16} className="snd" />{t.send}</button>
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      </main>
      <Footer t={t} />
      {toast && <div className="toast"><IconCheck size={15} />{toast}</div>}
    </div>
  );
}

/** Shown inside a tab before its agent has run: pick the job (and language), then start. */
function StartPanel({ kind, t, jobs, sel, lang, onStart }) {
  const [jobId, setJobId] = useState(sel?.id || jobs[0]?.id);
  const [l, setL] = useState(lang);
  const job = jobs.find((j) => j.id === jobId) || jobs[0];
  const i = kind === 'cv' ? 1 : kind === 'letter' ? 2 : 3;
  const G = GLYPHS[i];
  return (
    <div className="start-panel">
      <div className="sp-head">
        <div className="glyph lg"><G size={24} /></div>
        <div>
          <div className="eyebrow">{t.agents[i][0]} · {t.status.idle}</div>
          <h3>{t.start[kind].title}</h3>
          <p>{t.start[kind].desc}</p>
        </div>
      </div>
      <div className="sp-fields">
        <div className="field">
          <label>{t.start.whichJob}</label>
          <div className="select">
            <select value={job?.id} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => <option key={j.id} value={j.id}>{`${j.score}% · ${j.title} — ${j.company}`}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label>{t.start.language}</label>
          <Seg value={l} onChange={setL} options={[['en', 'English'], ['de', 'Deutsch']]} />
        </div>
      </div>
      <button className="btn primary lg" onClick={() => onStart(kind, job, l)}>
        <G size={18} />{t.start[kind].btn}
      </button>
    </div>
  );
}

function Footer({ t }) {
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <p className="safety"><IconShield size={16} />{t.safety}</p>
        <p className="muted small">{t.credit[0]} <span dir="ltr">Remotive · Himalayas · Jobicy · RemoteOK · Arbeitnow</span> · {t.credit[1]} <a href="https://www.instagram.com/farzadrezaie.ai/" target="_blank" rel="noreferrer" dir="ltr">@farzadrezaie.ai</a></p>
      </div>
    </footer>
  );
}
