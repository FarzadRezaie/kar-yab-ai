// Real job sources. All are free public APIs that ask for a link back to the
// original posting and a mention of their name — the UI shows the source badge
// on every card and «دیدن آگهی» always opens the original URL.
//
//   Remotive   https://remotive.com/api/remote-jobs        remote, worldwide
//   Himalayas  https://himalayas.app/jobs/api/search       remote, worldwide
//   Jobicy     https://jobicy.com/api/v2/remote-jobs       remote, worldwide
//   RemoteOK   https://remoteok.com/api                    remote, worldwide
//   Arbeitnow  https://www.arbeitnow.com/api/job-board-api on-site + remote, mostly Germany / Europe

const UA = 'Mozilla/5.0 (compatible; KaryabAI/1.0; +https://github.com/)';
const TIMEOUT = 25000;

// ---------------------------------------------------------------- countries
// names: words that mean "this country" in a job's location text
// regions: wider areas a remote job may be open to that include this country
export const COUNTRIES = {
  AF: { en: 'Afghanistan', fa: 'افغانستان', names: ['afghanistan'], regions: ['asia', 'south asia', 'central asia', 'middle east'], tz: 4.5 },
  PK: { en: 'Pakistan', fa: 'پاکستان', names: ['pakistan'], regions: ['asia', 'south asia', 'apac', 'asia pacific'], tz: 5 },
  IR: { en: 'Iran', fa: 'ایران', names: ['iran'], regions: ['asia', 'middle east'], tz: 3.5 },
  TR: { en: 'Turkey', fa: 'ترکیه', names: ['turkey', 'türkiye', 'turkiye'], regions: ['europe', 'emea', 'middle east'], tz: 3 },
  DE: { en: 'Germany', fa: 'آلمان', names: ['germany', 'deutschland', 'berlin', 'munich', 'münchen', 'hamburg', 'frankfurt', 'cologne', 'köln', 'stuttgart', 'düsseldorf', 'leipzig', 'dresden', 'hannover', 'nuremberg', 'nürnberg', 'bremen', 'essen', 'dortmund', 'bonn', 'karlsruhe', 'mannheim'], regions: ['europe', 'eu', 'emea', 'dach', 'european'], tz: 1 },
  AT: { en: 'Austria', fa: 'اتریش', names: ['austria', 'österreich', 'vienna', 'wien', 'graz', 'linz', 'salzburg', 'innsbruck'], regions: ['europe', 'eu', 'emea', 'dach', 'european'], tz: 1 },
  NL: { en: 'Netherlands', fa: 'هالند', names: ['netherlands', 'holland', 'amsterdam', 'rotterdam', 'utrecht', 'the hague', 'eindhoven'], regions: ['europe', 'eu', 'emea', 'european'], tz: 1 },
  SE: { en: 'Sweden', fa: 'سویدن', names: ['sweden', 'stockholm', 'gothenburg', 'göteborg', 'malmö', 'malmo', 'uppsala'], regions: ['europe', 'eu', 'emea', 'nordics', 'european'], tz: 1 },
  FR: { en: 'France', fa: 'فرانسه', names: ['france', 'paris', 'lyon', 'marseille', 'toulouse', 'lille', 'bordeaux', 'nantes'], regions: ['europe', 'eu', 'emea', 'european'], tz: 1 },
  GB: { en: 'United Kingdom', fa: 'انگلستان', names: ['united kingdom', 'uk', 'england', 'britain', 'great britain', 'london', 'manchester', 'birmingham', 'edinburgh', 'glasgow', 'leeds', 'bristol'], regions: ['europe', 'emea', 'european'], tz: 0 },
  US: { en: 'United States', fa: 'امریکا', names: ['united states', 'usa', 'us', 'u.s.', 'america'], regions: ['americas', 'north america'], tz: -5 },
  CA: { en: 'Canada', fa: 'کانادا', names: ['canada', 'toronto', 'vancouver', 'montreal', 'calgary', 'ottawa'], regions: ['americas', 'north america'], tz: -5 },
  AU: { en: 'Australia', fa: 'استرالیا', names: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide'], regions: ['apac', 'asia pacific', 'oceania'], tz: 10 },
  XX: { fa: 'دیگه', names: [], regions: [], tz: null },
};

const WORLDWIDE = ['worldwide', 'anywhere', 'global', 'globally', 'world', 'remote', 'international', 'fully remote', '100% remote'];

const word = (w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');

/** Is a job with this location text open to someone living in `cc`? */
export function locationOk(loc, cc, { remote = true } = {}) {
  const c = COUNTRIES[cc] || COUNTRIES.XX;
  const text = String(loc || '').toLowerCase().replace(/[()|/;]+/g, ',').trim();
  if (remote && (!text || WORLDWIDE.some((w) => text === w))) return true;
  const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
  // "Remote, Florida" is NOT worldwide: only when every part is a worldwide word
  if (remote && parts.length && parts.every((p) => WORLDWIDE.includes(p))) return true;
  if (c.names.some((n) => word(n).test(text))) return true;
  if (remote && c.regions.some((r) => word(r).test(text))) return true;
  return false;
}

// ---------------------------------------------------------------- helpers
// Demo mode reads saved real responses from server/fixtures instead of the internet.
let FIXTURES = false;
export const useFixtures = (on) => { FIXTURES = on; };
async function fixture(url) {
  const fs = await import('node:fs/promises');
  const name = ['remotive', 'himalayas', 'jobicy', 'remoteok'].find((n) => url.includes(n)) || 'arbeitnow';
  await new Promise((r) => setTimeout(r, 300 + Math.random() * 700));
  const data = JSON.parse(await fs.readFile(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
  return name === 'arbeitnow' && !url.endsWith('page=1') ? { data: [] } : data;
}

async function getJson(url, signal) {
  if (FIXTURES) return fixture(url);
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT);
  const stop = () => ac.abort();
  signal?.addEventListener('abort', stop);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', stop);
  }
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
export function stripHtml(html = '') {
  let s = String(html);
  for (let i = 0; i < 2; i++) s = s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m]); // some feeds double-escape
  return s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
const arr = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : []);
const isoDate = (v) => {
  if (!v) return '';
  const n = Number(v);
  const d = Number.isFinite(n) && n > 1e9 ? new Date(n < 1e12 ? n * 1000 : n) : new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};
const money = (min, max, cur = '$', per = '') => {
  const a = Number(min) || 0, b = Number(max) || 0;
  if (!a && !b) return '';
  const f = (x) => (x >= 1000 ? `${Math.round(x / 1000)}k` : String(x));
  return `${cur}${a && b ? `${f(a)}–${f(b)}` : f(a || b)}${per ? ` / ${per}` : ''}`;
};

// ---------------------------------------------------------------- sources
// Each returns normalized jobs: { id, title, company, location, url, source, type, salary, tags, excerpt, date, remote }

async function remotive(q, signal) {
  const d = await getJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=40`, signal);
  return (d.jobs || []).map((j) => ({
    id: `remotive-${j.id}`, title: j.title, company: j.company_name, location: j.candidate_required_location || 'Worldwide',
    url: j.url, source: 'Remotive', type: String(j.job_type || '').replace('_', ' '), salary: j.salary || '',
    tags: arr(j.tags).slice(0, 6), excerpt: stripHtml(j.description).slice(0, 600), date: isoDate(j.publication_date), remote: true,
  }));
}

async function himalayas(q, signal, cc) {
  // Himalayas can filter by the candidate's country itself — far more jobs open to e.g. Afghanistan.
  const en = COUNTRIES[cc]?.en;
  const filter = en ? `&country=${encodeURIComponent(en)}` : '&worldwide=true';
  const pages = await Promise.allSettled([0, 20].map((off) => getJson(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}${filter}&limit=20&offset=${off}`, signal)));
  const list = pages.flatMap((r) => (r.status === 'fulfilled' ? r.value.jobs || [] : []));
  if (pages.every((r) => r.status === 'rejected')) throw pages[0].reason;
  return list.map((j) => {
    const restr = arr(j.locationRestrictions);
    return {
      id: `himalayas-${j.guid || j.applicationLink}`, title: j.title, company: j.companyName,
      location: !restr.length ? 'Worldwide' : restr.length > 6 ? `${restr.length} countries${en && restr.includes(en) ? `, incl. ${en}` : ''}` : restr.join(', '),
      allowed: restr, tz: arr(j.timezoneRestrictions),
      url: j.applicationLink || j.guid, source: 'Himalayas', type: j.employmentType || '',
      salary: money(j.minSalary, j.maxSalary, j.currency && j.currency !== 'USD' ? `${j.currency} ` : '$', j.salaryPeriod === 'annual' ? 'year' : j.salaryPeriod || ''),
      tags: arr(j.categories).map((c) => String(c).replace(/-/g, ' ')).slice(0, 6),
      excerpt: stripHtml(j.description || j.excerpt).slice(0, 600), date: isoDate(j.pubDate), remote: true,
    };
  });
}

async function jobicy(q, signal) {
  const tag = q.toLowerCase().split(/\s+/)[0];
  const d = await getJson(`https://jobicy.com/api/v2/remote-jobs?count=40&tag=${encodeURIComponent(tag)}`, signal);
  return (d.jobs || []).map((j) => ({
    id: `jobicy-${j.id}`, title: stripHtml(j.jobTitle), company: j.companyName, location: j.jobGeo || 'Anywhere',
    url: j.url, source: 'Jobicy', type: arr(j.jobType).join(', '),
    salary: money(j.annualSalaryMin, j.annualSalaryMax, j.salaryCurrency ? `${j.salaryCurrency} ` : '$', 'year'),
    tags: arr(j.jobIndustry).map(stripHtml).slice(0, 6), excerpt: stripHtml(j.jobExcerpt || j.jobDescription).slice(0, 600),
    date: isoDate(j.pubDate), remote: true,
  }));
}

async function remoteok(q, signal) {
  const tag = q.toLowerCase().trim().split(/\s+/)[0];
  const d = await getJson(`https://remoteok.com/api?tag=${encodeURIComponent(tag)}`, signal);
  return (Array.isArray(d) ? d.slice(1) : []).map((j) => ({
    id: `remoteok-${j.id}`, title: j.position, company: j.company, location: j.location || 'Worldwide',
    url: j.url, source: 'RemoteOK', type: 'Full time', salary: money(j.salary_min, j.salary_max, '$', 'year'),
    tags: arr(j.tags).slice(0, 6), excerpt: stripHtml(j.description).slice(0, 600), date: isoDate(j.date || j.epoch), remote: true,
  }));
}

// Arbeitnow has no search: read the newest pages once and filter locally (cached 20 min).
let arbCache = { at: 0, jobs: [] };
async function arbeitnowAll(signal) {
  if (Date.now() - arbCache.at < 20 * 60 * 1000 && arbCache.jobs.length) return arbCache.jobs;
  const pages = await Promise.allSettled([1, 2, 3].map((p) => getJson(`https://www.arbeitnow.com/api/job-board-api?page=${p}`, signal)));
  const jobs = pages.flatMap((r) => (r.status === 'fulfilled' ? r.value.data || [] : [])).map((j) => ({
    id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name, location: j.location || (j.remote ? 'Remote' : 'Germany'),
    url: j.url, source: 'Arbeitnow', type: arr(j.job_types).join(', ') || (j.remote ? 'Remote' : 'On-site'), salary: '',
    tags: arr(j.tags).slice(0, 6), excerpt: stripHtml(j.description).slice(0, 600), date: isoDate(j.created_at), remote: !!j.remote,
  }));
  if (jobs.length) arbCache = { at: Date.now(), jobs };
  return jobs;
}
// Words that say nothing about the field: "react developer" should match "Frontend Engineer (React)".
const GENERIC = new Set(['developer', 'engineer', 'senior', 'junior', 'lead', 'specialist', 'manager', 'remote', 'mid', 'level', 'staff', 'entwickler', 'and', 'the', 'of', 'm/w/d', 'w/m/d']);
async function arbeitnow(keywords, signal) {
  const all = await arbeitnowAll(signal);
  const cores = new Set();
  for (const k of keywords.map((x) => x.toLowerCase())) {
    const words = k.split(/[\s/,-]+/).filter((w) => w.length > 1);
    const core = words.filter((w) => !GENERIC.has(w));
    (core.length ? core : words).forEach((w) => cores.add(w));
  }
  const list = [...cores];
  return all.filter((j) => {
    const hay = ` ${j.title} ${j.tags.join(' ')} `.toLowerCase();
    return list.some((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(hay));
  });
}

export const SOURCES = ['Remotive', 'Himalayas', 'Jobicy', 'RemoteOK', 'Arbeitnow'];

/**
 * Search every source for the given English keywords and keep only jobs the
 * person can actually take from where they live.
 * onSource(name, { ok, count, error }) reports progress per source.
 */
export async function searchJobs({ keywords, country, workType }, { signal, onSource } = {}) {
  const kws = [...new Set(keywords.map((k) => String(k).trim()).filter(Boolean))].slice(0, 3);
  const remote = workType !== 'onsite';
  const c = COUNTRIES[country] || COUNTRIES.XX;

  const plan = remote
    ? [['Remotive', (k) => remotive(k, signal)], ['Himalayas', (k) => himalayas(k, signal, country)], ['Jobicy', (k) => jobicy(k, signal)], ['RemoteOK', (k) => remoteok(k, signal)]]
    : [];

  const results = [];
  await Promise.all(plan.map(async ([name, fn]) => {
    const got = await Promise.allSettled(kws.map(fn));
    const jobs = got.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    const failed = got.every((r) => r.status === 'rejected');
    onSource?.(name, { ok: !failed, count: jobs.length, error: failed ? String(got[0]?.reason?.message || 'no response') : '' });
    results.push(...jobs);
  }));

  // Arbeitnow: always for on-site; for remote it adds the few remote jobs it has.
  try {
    const arb = await arbeitnow(kws, signal);
    const use = remote ? arb.filter((j) => j.remote) : arb.filter((j) => !j.remote);
    onSource?.('Arbeitnow', { ok: true, count: use.length });
    results.push(...use);
  } catch (e) {
    onSource?.('Arbeitnow', { ok: false, count: 0, error: e.message });
  }

  // de-duplicate (same title + company across sources)
  const seen = new Set();
  const unique = results.filter((j) => {
    if (!j.title || !j.url) return false;
    const k = `${j.title}|${j.company}`.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const open = unique.filter((j) => {
    if (remote) {
      if (j.tz?.length && c.tz != null && !j.tz.some((z) => Math.abs(Number(z) - c.tz) <= 1)) return false;
      if (j.allowed?.length) return !c.en || j.allowed.includes(c.en);
      return locationOk(j.location, country, { remote: true });
    }
    // on-site: the job must be in the person's country (city names count)
    return country === 'XX' ? true : locationOk(j.location, country, { remote: false });
  });

  open.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return { all: unique.length, open };
}
