// Demo mode (`npm run mock`): realistic canned answers so the whole UI can be
// tried and recorded without an API key. Job listings in demo mode are real
// saved responses from the job APIs (server/fixtures).

export function mockKeywords(role, ui = 'fa') {
  const r = String(role || '').toLowerCase();
  const keywords = /design|دیزاین/.test(r) ? ['designer', 'ui', 'figma']
    : /ترجم|translat/.test(r) ? ['translator', 'content', 'writer']
      : /حساب|account/.test(r) ? ['accountant', 'finance', 'bookkeeping']
        : ['react', 'frontend', 'javascript'];
  return {
    keywords,
    summary: ui === 'en' ? 'A mid-level developer with React and Java experience — there are many remote jobs in this field.' : 'یک برنامه‌نویس سطح متوسط هستی کتی تجربهٔ React و Java؛ کارهای ریموت ده ای بخش زیاد اس.',
  };
}

export function mockRank(jobs, keywords, ui = 'fa') {
  const kws = keywords.map((k) => k.toLowerCase());
  const why = ui === 'en' ? [
    'Your React and TypeScript experience matches this role.',
    'Open worldwide, and the level matches your experience.',
    'Your skills fit, but they want experience in a large team.',
    'Strong frontend fit, but your CV shows little Python.',
    'Remote role; working-level English is enough.',
  ] : [
    'تجربهٔ React و TypeScript تو کتی ای کار جور اس.',
    'از هر جای دنیا قبول میکنن و سطح کار کتی تجربهٔ تو برابر اس.',
    'مهارت‌هایت جور اس، مگم سابقهٔ کار تیمی بزرگ ره میخایه.',
    'بخش فرانت‌اند قوی اس، مگم تجربهٔ Python ده سی‌وی‌ات کم اس.',
    'کار ریموت اس و انگلیسی کاری کافی اس.',
  ];
  return jobs.map((j, i) => {
    const hay = `${j.title} ${j.tags.join(' ')}`.toLowerCase();
    const hits = kws.filter((k) => hay.includes(k)).length;
    return { id: j.id, score: Math.min(94, 48 + hits * 17 + ((i * 7) % 13)), why: why[i % why.length] };
  }).sort((a, b) => b.score - a.score).slice(0, 8);
}

export function mockCv(job, language, ui = 'fa') {
  const de = language === 'de';
  return `# Ahmad Karimi
Remote · ahmad@example.com · github.com/your-username

## ${de ? 'Profil' : 'Summary'}
${de ? `Full-Stack-Entwickler mit Schwerpunkt Frontend (React, TypeScript) und Erfahrung mit Spring-Boot-Backends. Bewirbt sich als ${job.title} bei ${job.company}.` : `Full-stack developer focused on frontend (React, TypeScript) with hands-on Spring Boot backend experience. Applying for ${job.title} at ${job.company}.`}

## ${de ? 'Kenntnisse' : 'Skills'}
- React, TypeScript, Vite, Vue.js
- Java 17, Spring Boot, REST APIs, MySQL
- Git, CI/CD, Agile teamwork

## ${de ? 'Berufserfahrung' : 'Experience'}
**Full-Stack Developer** — NovaSoft (remote) · 2025–present
- ${de ? 'Entwickelt die Backend-Services einer KI-Lebenslauf-Plattform.' : 'Builds the backend services of an AI resume platform used in production.'}
- ${de ? 'Setzt Export-Pipelines und REST-Endpunkte um.' : 'Delivered export pipelines and REST endpoints end to end.'}

## ${de ? 'Ausbildung' : 'Education'}
Diploma in IT Solutions — IT Institute, Kabul · 2021–2024

## ${de ? 'Sprachen' : 'Languages'}
Dari (native), English (professional)
===NOTES===
${ui === 'en' ? `- Rewrote the summary specifically for "${job.title}" so it catches the eye in the first seconds.
- Moved React and TypeScript up, because this role is mostly frontend.
- This job asks for testing experience (Jest), which your CV doesn't show — add it if you have it.
- Nothing was added that wasn't in your original CV.` : `- خلاصهٔ اول سی‌وی ره دقیق برای «${job.title}» نوشتم که ده چند ثانیهٔ اول چشم بخوره.
- مهارت‌های React و TypeScript ره بالاتر آوردم، چون ای کار بیشتر فرانت‌اند اس.
- ای کار تجربهٔ تست‌نویسی (Jest) میخایه که ده سی‌وی‌ات نیس؛ اگه داری، اضافه کو.
- هیچ چیزی که ده سی‌وی اصلی نبود، اضافه نکدم.`}`;
}

export function mockLetter(job, language) {
  if (language === 'de') {
    return `Sehr geehrtes Team von ${job.company},

als Full-Stack-Entwickler mit Schwerpunkt auf React und TypeScript hat mich Ihre Ausschreibung „${job.title}" sofort angesprochen.

In meiner aktuellen Remote-Position entwickle ich die Backend-Services einer KI-gestützten Lebenslauf-Plattform und arbeite eng mit dem Frontend-Team zusammen. Dabei habe ich gelernt, sauberen, wartbaren Code unter realen Bedingungen zu liefern.

Besonders reizt mich an ${job.company}, Produkte zu bauen, die Menschen täglich nutzen. Ich arbeite selbstständig, kommuniziere klar und bin es gewohnt, über Zeitzonen hinweg zu arbeiten.

Ich freue mich darauf, Ihnen in einem Gespräch mehr zu erzählen.

Mit freundlichen Grüßen
Ahmad Karimi`;
  }
  return `Dear Hiring Team at ${job.company},

Your opening for ${job.title} stood out to me right away — it sits exactly where my experience is strongest: modern React and TypeScript on the front, with a solid understanding of the services behind it.

In my current remote role I build the backend services of an AI resume platform that runs in production, working closely with the frontend team. It taught me to ship clean, maintainable code and to own features from the API to the screen.

What draws me to ${job.company} is the chance to build things people use every day. I work independently, communicate clearly in English, and I am used to collaborating across time zones.

I would be glad to talk about how I can contribute to your team.

Kind regards,
Ahmad Karimi`;
}

const QUESTIONS = [
  (j) => `Hi, I'm Sarah, hiring manager at ${j.company}. Thanks for joining. To start, tell me a bit about yourself and why this ${j.title} role interests you.`,
  () => 'Walk me through a recent project you are proud of. What was your exact part in it?',
  () => 'Tell me about a time you disagreed with a teammate. How did you handle it?',
  () => 'How do you make sure your code is reliable before it goes to production?',
  () => 'We are a remote team across several time zones. How do you stay productive and keep others informed?',
];
const TIPS_EN = [
  'Good answer — add a number, e.g. “made the page 40% faster”.',
  'Use the STAR method: situation, task, action, result.',
  'Be shorter and sharper; interviewers stop listening after 2 minutes.',
  'Name the tools (e.g. Jest, GitHub Actions) to show real experience.',
  'End with one positive sentence about the value you bring to the team.',
];
const TIPS = [
  'جواب خوب بود، مگم یک مثال عددی بتی، مثلاً «سرعت صفحه ره ۴۰٪ بیشتر کدم».',
  'از روش STAR استفاده کو: وضعیت، وظیفه، کاری که کدی، نتیجه.',
  'کوتاه‌تر و دقیق‌تر بگو؛ مصاحبه‌گر بیشتر از ۲ دقیقه گوش نمیته.',
  'نام ابزارها ره بگو (مثلاً Jest، GitHub Actions) تا نشان بتی واقعاً کار کدی.',
  'آخر جوابت یک جملهٔ مثبت بگو که نشان بته برای تیم ارزش داری.',
];
export function mockInterview(job, history, answer, ui = 'fa') {
  const tips = ui === 'en' ? TIPS_EN : TIPS;
  if (answer == null) return { nextQuestion: QUESTIONS[0](job), done: false };
  const n = history.length + 1;
  const score = Math.min(10, Math.max(3, Math.round(String(answer).trim().split(/\s+/).length / 6) + 4));
  if (n >= QUESTIONS.length) {
    return {
      score, tipDari: tips[(n - 1) % tips.length], done: true,
      final: ui === 'en' ? { score: 72, strengths: ['Your answers were honest and clear.', 'You explained remote work experience well.'], improve: ['Give more numbers and results.', 'Answer behavioural questions with STAR.'] } : { score: 72, strengths: ['جواب‌هایت صادقانه و روشن بود.', 'تجربهٔ کار ریموت ره خوب توضیح دادی.'], improve: ['مثال‌های عددی بیشتر بتی.', 'جواب‌های رفتاری ره کتی روش STAR بگو.'] },
    };
  }
  return { score, tipDari: tips[(n - 1) % tips.length], nextQuestion: QUESTIONS[n](job), done: false };
}
