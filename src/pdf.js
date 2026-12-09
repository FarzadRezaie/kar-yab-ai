// Real PDF export (A4) for the CV and the cover letter — built in the browser with jsPDF.
// CVs and letters are in English or German, so the built-in Helvetica font is enough
// (it covers ä ö ü ß é and the usual punctuation).

const A4 = { w: 210, h: 297 };
const M = 18; // page margin (mm)
const INK = [20, 24, 33], MUTED = [95, 102, 118], ACCENT = [47, 95, 191], RULE = [210, 214, 222];

// Characters Helvetica can't draw → close equivalents
const clean = (s) => String(s)
  .replace(/[‘’]/g, "'").replace(/[“”„]/g, '"')
  .replace(/[‐-―−]/g, '-').replace(/…/g, '...').replace(/[•●▪]/g, '-')
  .replace(/ /g, ' ').replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ]/g, '');

async function newDoc() {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'mm', format: 'a4', compress: true });
}

/** Writes lines and adds pages when needed. */
function writer(doc) {
  let y = M;
  const W = A4.w - M * 2;
  const ensure = (h) => { if (y + h > A4.h - M) { doc.addPage(); y = M; } };
  const lh = (size, k = 1.38) => (size * 0.3528) * k; // pt → mm line height

  /** text with **bold** parts, wrapped to width, starting at x */
  function rich(text, { size = 10, x = M, width = W, color = INK, gap = 0 } = {}) {
    doc.setFontSize(size);
    const parts = clean(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p) => (p.startsWith('**') && p.endsWith('**') ? { b: true, t: p.slice(2, -2) } : { b: false, t: p.replace(/\*/g, '') }));
    // word-wrap across bold/normal runs
    const words = [];
    parts.forEach((p) => p.t.split(/(\s+)/).forEach((w) => { if (w) words.push({ b: p.b, t: w }); }));
    let line = [], lineW = 0;
    const width_ = (w) => { doc.setFont('helvetica', w.b ? 'bold' : 'normal'); return doc.getTextWidth(w.t); };
    const flush = () => {
      ensure(lh(size));
      let cx = x;
      while (line.length && !line[0].t.trim()) line.shift();
      // merge same-style words into runs so spacing is exact
      const runs = [];
      line.forEach((w) => { const last = runs[runs.length - 1]; if (last && last.b === w.b) last.t += w.t; else runs.push({ ...w }); });
      runs.forEach((r) => {
        doc.setFont('helvetica', r.b ? 'bold' : 'normal'); doc.setTextColor(...color);
        const lead = r.t.match(/^\s*/)[0].length; // keep spaces at the start of a run as real offset
        if (lead) cx += doc.getTextWidth(' ') * lead;
        const body = r.t.slice(lead);
        doc.text(body, cx, y + lh(size) * 0.75);
        cx += doc.getTextWidth(body.replace(/\s+$/, '')) + (body.match(/\s+$/) ? doc.getTextWidth(' ') : 0);
      });
      y += lh(size); line = []; lineW = 0;
    };
    words.forEach((w) => {
      const ww = width_(w);
      if (lineW + ww > width && line.some((l) => l.t.trim()) && w.t.trim()) flush();
      line.push(w); lineW += ww;
    });
    if (line.length) flush();
    y += gap;
  }

  return {
    get y() { return y; }, set y(v) { y = v; }, W, ensure, rich, lh,
    rule(color = RULE, gapAfter = 3) { ensure(2); doc.setDrawColor(...color); doc.setLineWidth(0.3); doc.line(M, y, A4.w - M, y); y += gapAfter; },
    space(mm) { y += mm; },
  };
}

function footer(doc, label) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED);
    if (n > 1) doc.text(`${label} · ${i}/${n}`, A4.w - M, A4.h - 9, { align: 'right' });
  }
}

/** CV markdown (# name, ## sections, - bullets, **bold**) → PDF */
export async function cvToPdf(markdown, fileName) {
  const doc = await newDoc();
  const w = writer(doc);
  const lines = String(markdown).split('===NOTES===')[0].split('\n');
  let name = 'CV', afterName = false;

  lines.forEach((raw) => {
    const l = raw.trimEnd();
    if (!l.trim()) { if (!afterName) w.space(1.2); return; }
    if (l.startsWith('# ')) {
      name = clean(l.slice(2)).trim();
      w.rich(`**${name}**`, { size: 22, color: INK, gap: 1 });
      afterName = true;
      return;
    }
    if (afterName && !l.startsWith('#')) { // contact line(s) right under the name
      w.rich(l, { size: 9.5, color: MUTED, gap: 0.5 });
      return;
    }
    afterName = false;
    if (l.startsWith('## ')) {
      w.space(4); w.ensure(12);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...ACCENT);
      doc.text(clean(l.slice(3)).toUpperCase(), M, w.y + 3.6, { charSpace: 0.4 });
      w.y += 5.5; w.rule(RULE, 2.5);
      return;
    }
    if (l.startsWith('### ')) { w.space(1.5); w.rich(`**${l.slice(4)}**`, { size: 10.5, gap: 0.5 }); return; }
    const bullet = l.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      w.ensure(w.lh(10));
      doc.setFillColor(...MUTED); doc.circle(M + 1.3, w.y + 2.35, 0.55, 'F');
      w.rich(bullet[1], { size: 10, x: M + 5, width: w.W - 5, gap: 0.8 });
      return;
    }
    if (/^\*[^*].*\*$/.test(l.trim())) { w.rich(l.trim().slice(1, -1), { size: 9.5, color: MUTED, gap: 0.6 }); return; } // *dates*
    w.rich(l, { size: 10, gap: 1 });
  });

  footer(doc, name);
  doc.setProperties({ title: `${name} — CV`, creator: 'Karyab AI' });
  doc.save(fileName);
}

/** Plain-text cover letter → PDF */
export async function letterToPdf(text, fileName) {
  const doc = await newDoc();
  const w = writer(doc);
  w.space(8);
  String(text).split('\n').forEach((p) => {
    if (!p.trim()) { w.space(3.5); return; }
    w.rich(p.trim(), { size: 11, gap: 0.4 });
  });
  footer(doc, 'Cover letter');
  doc.setProperties({ title: 'Cover letter', creator: 'Karyab AI' });
  doc.save(fileName);
}
