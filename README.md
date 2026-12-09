<div dir="rtl">

# کاریاب AI

**۴ کارمند AI که برت کار پیدا میکنن.** سی‌وی خود ره بانداز؛ کاریاب کارهای واقعی ره از ۵ سایت کار پیدا میکنه و کتی سی‌وی تو مقایسه میکنه، سی‌وی‌ساز سی‌وی‌ات ره برای همو کار دوباره مینویسه، نامه‌نویس نامهٔ درخواست کار مینویسه، و مصاحبه‌گر کتی تو مصاحبهٔ تمرینی میکنه.

</div>

**A team of 4 AI agents that finds real jobs for you.** Built for Afghans in Afghanistan looking for remote work, and for Afghans abroad looking for remote or local jobs.

![screenshot](docs/screenshot.png)

| Agent | What it does |
|---|---|
| **کاریاب** (Job Finder) | Turns your CV into search terms, searches 5 live job boards, keeps only jobs open to people in **your country**, and scores each one against your CV (0–100) with a one-line reason in Dari |
| **سی‌وی‌ساز** (CV Writer) | Rewrites your CV for the chosen job in English or German (ATS-friendly). Edit it in the app and download it as a PDF. **Never invents experience** — it tells you in Dari what the job wants that your CV doesn't show |
| **نامه‌نویس** (Cover Letter) | A short, honest cover letter in English or German |
| **مصاحبه‌گر** (Interviewer) | A 5-question practice interview for that exact role, a score for every answer, a Dari tip, and a final report |

**Job sources** (free public APIs — every card links to the original posting): [Remotive](https://remotive.com), [Himalayas](https://himalayas.app), [Jobicy](https://jobicy.com), [Remote OK](https://remoteok.com), [Arbeitnow](https://www.arbeitnow.com). Remote jobs worldwide; on-site jobs for Germany and Europe.

## Run it (5 minutes)

You need **Node.js 18.17+** ([nodejs.org](https://nodejs.org)).

```bash
git clone https://github.com/<your-username>/kar-yab-ai.git
cd kar-yab-ai
npm install
cp .env.example .env      # put your API key in .env
npm run build
npm start                 # → http://localhost:8787
```

**Windows:** just double-click `start.bat`.
**No key yet?** `npm run mock` — demo mode with real saved job listings and sample answers.

### Which AI model?

Any OpenAI-compatible API. The free **Google Gemini** key works well:

1. Get a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
2. In `.env`:
```
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
LLM_API_KEY=your-key
LLM_MODEL=gemini-2.5-flash
```
OpenAI, OpenRouter, Groq and local Ollama also work — see `.env.example`.

## Privacy & safety

- Your CV is sent only to the AI model you configured, for this search. Nothing is stored.
- The CV writer and letter writer are instructed never to invent experience, employers or degrees.
- <span dir="rtl">هیچ کار واقعی از تو پیسه نمیخایه. اگه کسی برای کار پیسه خواست، کلاهبرداری اس.</span>

## Project structure

```
server/
  jobs.js      5 job sources, normalising, country filter ("is this remote job open to Afghanistan?")
  prompts.js   the 4 agents' instructions (Dari style + honesty rules)
  llm.js       tiny OpenAI-compatible client (streaming + JSON)
  index.js     API: /api/agents/find (SSE), /cv (SSE), /letter (SSE), /interview, /cv/parse
  mock.js      demo-mode answers;  fixtures/  saved real job API responses for demo mode
src/
  App.jsx      the whole UI (RTL Dari), api.js, icons.jsx, styles.css
```

Built by [@farzadrezaie.ai](https://instagram.com/farzadrezaie.ai) · MIT License
