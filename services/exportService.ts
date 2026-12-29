import { Course } from '../types';
import { coverUrl } from '../components/brand/Art';
import { labelsFor, loadPicture, outline, Piece, Run } from './courseOutline';

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
   .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'cours';

type RGB = [number, number, number];

// The PDF's built-in fonts cover Western European letters only.
const SWAP: Record<string, string> = { '→': '->', '←': '<-', '⇒': '=>', '↔': '<->', '≈': '~', '≤': '<=', '≥': '>=', '≠': '!=', '−': '-', '\u202f': '\u00a0', '\u2009': '\u00a0', '✓': 'v', '✔': 'v', '✗': 'x', '₂': '2', '₃': '3', 'π': 'pi', 'Δ': 'Delta', 'λ': 'lambda', '∞': 'infini' };
const OFF: Record<string, number> = { 'œ': 0.414, 'Œ': 0.47, 'Š': 0.137, 'Ž': 0.081, 'Ÿ': 0.007, '€': 0.026, '\u00a0': -0.252 };
const pdfText = (s: string) => Array.from(String(s)).map((c) => SWAP[c] ?? c).join('').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '');
const beyondLatin = (c: Course) => /[\u0370-\u1fff\u3040-\u9fff\uac00-\ud7af\ufb50-\ufefc]{3,}/.test([c.title, c.description, ...c.modules.map((m) => m.title + m.lessons.map((l) => l.title).join(''))].join(' '));

/* ---- PDF ---- */

const buildCoursePdfDoc = async (course: Course) => {
  if (beyondLatin(course)) throw new Error('pdf_script');
  const { jsPDF } = await import('jspdf');
  const [mods, cover] = await Promise.all([outline(course), loadPicture(coverUrl(course), 1400)]);
  const l = labelsFor(course);
  const PAPER: RGB = [16, 16, 16]; const WHITE: RGB = [255, 255, 255];
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 58;
  const CW = W - M * 2;
  const INK: RGB = [16, 16, 16]; const DIM: RGB = [104, 104, 104]; const PANEL: RGB = [242, 242, 240]; const WARN: RGB = [226, 226, 224];
  let y = M;
  const fill = (c: RGB) => doc.setFillColor(...c);
  const font = (style: string, size: number, color: RGB = INK, name = 'helvetica') => { doc.setFont(name, style); doc.setFontSize(size); doc.setTextColor(...color); };
  const room = (h: number) => { if (y + h > H - 62) { doc.addPage(); y = 74; } };
  const mark = (x: number, top: number, s: number, color: RGB, eye: RGB) => {
    const u = s / 24; fill(color);
    doc.rect(x + 5 * u, top + 2 * u, 4 * u, 9 * u, 'F'); doc.rect(x + 11 * u, top + 2 * u, 4 * u, 9 * u, 'F');
    doc.roundedRect(x, top + 9 * u, 24 * u, 13 * u, 2 * u, 2 * u, 'F'); fill(eye); doc.roundedRect(x + 15 * u, top + 15 * u, 4 * u, 4 * u, 1.2 * u, 1.2 * u, 'F');
  };

  // Wraps bold, italic and plain words together on the same lines.
  type Word = Run & { w: number };
  const styled = (r: Run, size: number) => { doc.setFont(r.code ? 'courier' : 'helvetica', r.bold ? (r.italic && !r.code ? 'bolditalic' : 'bold') : r.italic && !r.code ? 'italic' : 'normal'); doc.setFontSize(r.code ? size * 0.95 : size); };
  // jsPDF does not know the width of a few characters ("cœur" ate the space after it).
  const measure = (text: string): number => doc.getTextWidth(text) + (doc.getFont().fontName === 'courier' ? 0 : Array.from(text).reduce((n, c) => n + (OFF[c] || 0), 0) * doc.getFontSize());
  const wrap = (runs: Run[], width: number, size: number): Word[][] => {
    const lines: Word[][] = [[]]; let used = 0;
    runs.forEach((r) => pdfText(r.text).split(/( +|\n)/).filter(Boolean).forEach((text) => {
      styled(r, size);
      const w = measure(text);
      if (text === '\n') { lines.push([]); used = 0; return; }
      if (used + w > width && text.trim() && used) { lines.push([]); used = 0; }
      if (!text.trim() && !used) return;
      if (w > width) {
        (doc.splitTextToSize(text, width) as string[]).forEach((t, i) => { if (i) lines.push([]); const tw = measure(t); lines[lines.length - 1].push({ ...r, text: t, w: tw }); used = tw; });
        return;
      }
      lines[lines.length - 1].push({ ...r, text, w }); used += w;
    }));
    return lines.filter((x, i) => x.length || i);
  };
  const drawLine = (ws: Word[], x: number, at: number, size: number, color: RGB) => { let cx = x; ws.forEach((r) => { styled(r, size); doc.setTextColor(...color); doc.text(r.text, cx, at); cx += r.w; }); };

  // Each piece is measured, then drawn: boxes know their height beforehand.
  const height = (p: Piece, width: number): number => {
    if (p.k === 'p') return wrap(p.runs, width, 11).length * 16.5 + 8;
    if (p.k === 'li') return wrap(p.runs, width - 20 - p.depth * 16, 11).length * 16.5 + 5;
    if (p.k === 'h') return wrap([{ text: p.text, bold: true }], width, 15).length * 19 + 16;
    if (p.k === 'code') { font('normal', 9, INK, 'courier'); return (doc.splitTextToSize(pdfText(p.text), width - 24) as string[]).length * 13 + 32; }
    if (p.k === 'table') return tableRows(p, width).reduce((n, r) => n + r.h, 0) + 14;
    if (p.k === 'bars') return p.items.length * 30 + (p.title ? 28 : 0) + (p.note ? 22 : 0) + 34;
    if (p.k === 'img') return Math.min(330, (width * p.pic.h) / p.pic.w) + (p.caption ? 30 : 16);
    return 0;
  };
  const tableRows = (p: Extract<Piece, { k: 'table' }>, width: number) => {
    const n = Math.max(1, p.head.length); const narrow = n === 2 && p.rows.every((r) => (r[0] || '').length < 22) && p.rows.some((r) => (r[1] || '').length > 40);
    const cols = narrow ? [width * 0.24, width * 0.76] : Array.from({ length: n }, () => width / n);
    return [p.head, ...p.rows].map((r, i) => {
      const cells = cols.map((w, j) => wrap([{ text: String(r[j] ?? ''), bold: !i }], w - 18, 10));
      return { cells, cols, head: !i, h: Math.max(1, ...cells.map((c) => c.length)) * 14 + 13 };
    });
  };
  const draw = (p: Piece, x: number, width: number) => {
    if (p.k === 'p' || p.k === 'li') {
      const pad = p.k === 'li' ? 20 + p.depth * 16 : 0;
      wrap(p.runs, width - pad, 11).forEach((ws, i) => {
        room(17);
        if (p.k === 'li' && !i && p.mark) { font(p.mark === '•' ? 'normal' : 'bold', 11); doc.text(p.mark, x + pad - 18, y + 11); }
        drawLine(ws, x + pad, y + 11, 11, p.k === 'p' && p.dim ? DIM : INK); y += 16.5;
      });
      y += p.k === 'p' ? 8 : 5;
    } else if (p.k === 'h') {
      room(height(p, width) + 40); y += 8;
      wrap([{ text: p.text, bold: true }], width, 15).forEach((ws) => { drawLine(ws, x, y + 14, 15, INK); y += 19; }); y += 8;
    } else if (p.k === 'code') {
      font('normal', 9, INK, 'courier');
      const lines = doc.splitTextToSize(pdfText(p.text), width - 24) as string[];
      for (let i = 0; i < lines.length;) {
        room(50);
        const n = Math.min(lines.length - i, Math.max(1, Math.floor((H - 62 - y - 24) / 13)));
        fill([28, 28, 28]); doc.roundedRect(x, y, width, n * 13 + 20, 9, 9, 'F');
        font('normal', 9, [240, 240, 240], 'courier');
        lines.slice(i, i + n).forEach((t, j) => doc.text(t, x + 12, y + 20 + j * 13));
        y += n * 13 + 32; i += n;
      }
    } else if (p.k === 'table') {
      tableRows(p, width).forEach((r) => {
        room(r.h);
        if (r.head) { fill(INK); doc.roundedRect(x, y, width, r.h, 6, 6, 'F'); }
        let cx = x;
        r.cells.forEach((c, j) => { c.forEach((ws, i) => drawLine(ws, cx + 9, y + 15 + i * 14, 10, r.head ? [255, 255, 255] : INK)); cx += r.cols[j]; });
        y += r.h;
        if (!r.head) { doc.setDrawColor(220, 220, 217); doc.setLineWidth(0.6); doc.line(x, y, x + width, y); }
      });
      y += 14;
    } else if (p.k === 'bars') {
      room(Math.min(height(p, width), 500));
      if (p.title) { font('bold', 12); doc.text(pdfText(p.title), x, y + 12); y += 28; }
      const top = Math.max(...p.items.map((i) => Math.abs(i.value)), 1e-9);
      p.items.forEach((i) => {
        room(30);
        font('normal', 10); doc.text(pdfText(i.label), x, y + 9);
        font('bold', 10); doc.text(pdfText(`${i.value.toLocaleString(course.language === 'en' ? 'en-GB' : 'fr-FR')} ${p.unit}`), x + width, y + 9, { align: 'right' });
        fill([224, 224, 221]); doc.roundedRect(x, y + 14, width, 8, 3, 3, 'F'); fill(INK); doc.roundedRect(x, y + 14, Math.max(6, (width * Math.abs(i.value)) / top), 8, 3, 3, 'F');
        y += 30;
      });
      if (p.note) { font('normal', 9, DIM); doc.text(doc.splitTextToSize(pdfText(p.note), width), x, y + 9); y += 22; }
      y += 12;
    } else if (p.k === 'img') {
      const h = Math.min(330, (width * p.pic.h) / p.pic.w); const w = (h * p.pic.w) / p.pic.h;
      room(h + 30);
      doc.addImage(p.pic.data, 'JPEG', x + (width - w) / 2, y, w, h, undefined, 'FAST'); y += h + 14;
      if (p.caption) { font('normal', 9.5, DIM); (doc.splitTextToSize(pdfText(p.caption), width) as string[]).forEach((t) => { doc.text(t, x, y + 4); y += 13; }); y += 10; }
    } else if (p.k === 'box') {
      const pad = 18; const inner = width - pad * 2;
      const title = wrap([{ text: p.title, bold: true }], inner, 12);
      const whole = title.length * 16 + 8 + p.body.reduce((n, q) => n + height(q, inner), 0) + pad * 2 - 6;
      if (whole < H - 140) {
        room(whole);
        fill(p.tone === 'warning' ? WARN : p.tone === 'idea' ? PANEL : [250, 250, 249]); doc.roundedRect(x, y, width, whole, 12, 12, 'F');
        if (p.tone === 'plain') { doc.setDrawColor(210, 210, 206); doc.setLineWidth(0.8); doc.roundedRect(x, y, width, whole, 12, 12, 'S'); }
        const end = y + whole; y += pad;
        title.forEach((ws) => { drawLine(ws, x + pad, y + 10, 12, INK); y += 16; }); y += 8;
        p.body.forEach((q) => draw(q, x + pad, inner));
        y = Math.max(y, end) + 14;
      } else { draw({ k: 'h', text: p.title }, x, width); p.body.forEach((q) => draw(q, x, width)); }
    }
  };

  // Cover page in the colour of the course.
  fill(PAPER); doc.rect(0, 0, W, H, 'F');
  const ink = WHITE;
  if (cover) {
    const box = H * 0.42; const k = Math.max(W / cover.w, box / cover.h);
    doc.addImage(cover.data, 'JPEG', (W - cover.w * k) / 2, (box - cover.h * k) / 2, cover.w * k, cover.h * k, undefined, 'FAST');
    fill(PAPER); doc.rect(0, box, W, H - box, 'F');
  } else mark(M, 90, 190, ink, PAPER);
  font('bold', 38, ink);
  let ty = H * 0.42 + 78;
  (doc.splitTextToSize(pdfText(course.title), CW) as string[]).forEach((t) => { doc.text(t, M, ty); ty += 42; });
  font('normal', 14, ink); ty += 2;
  (doc.splitTextToSize(pdfText(course.description || ''), CW * 0.92) as string[]).slice(0, 7).forEach((t) => { doc.text(t, M, ty); ty += 21; });
  font('normal', 11, ink); doc.text(pdfText([course.author, course.category].filter(Boolean).join('  ·  ')), M, H - 60);
  mark(W - M - 30, H - 86, 30, ink, PAPER);

  doc.addPage(); y = 74;
  font('bold', 26); doc.text(l.contents, M, y + 20); y += 58;
  let n = 0;
  mods.forEach((m) => {
    if (mods.length > 1) { room(60); draw({ k: 'p', runs: [{ text: m.title, bold: true }] }, M, CW); }
    m.lessons.forEach((x) => draw({ k: 'li', runs: [{ text: x.title }], mark: `${++n}.`, depth: 0 }, M, CW));
    y += 10;
  });
  n = 0;
  mods.forEach((m) => m.lessons.forEach((x) => {
    doc.addPage(); y = 74; n += 1;
    font('bold', 11, DIM); doc.text(pdfText(mods.length > 1 ? `${n}  ·  ${m.title}` : String(n)), M, y); y += 14;
    wrap([{ text: x.title, bold: true }], CW, 25).forEach((ws) => { drawLine(ws, M, y + 24, 25, INK); y += 30; });
    y += 20;
    x.pieces.forEach((p) => draw(p, M, CW));
  }));

  const pages = doc.getNumberOfPages();
  for (let i = 2; i <= pages; i++) {
    doc.setPage(i);
    font('normal', 9, DIM);
    const short = pdfText(course.title);
    doc.text(short.length > 80 ? `${short.slice(0, 79)}…` : short, M, H - 32);
    doc.text(`${i} / ${pages}`, W - M, H - 32, { align: 'right' });
  }
  return doc;
};

export const exportCoursePdf = async (course: Course): Promise<void> => { (await buildCoursePdfDoc(course)).save(`${slugify(course.title)}.pdf`); };
export const buildCoursePdfBlob = async (course: Course): Promise<Blob> => (await buildCoursePdfDoc(course)).output('blob');

/* ---- Word ---- */

// Also used for Google Docs: Drive turns an uploaded .docx into a native Doc.
export const buildCourseDocxBlob = async (course: Course): Promise<Blob> => {
  const { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, BorderStyle, Table, TableRow, TableCell, WidthType, Footer, PageNumber, ShadingType } = await import('docx');
  const [mods, cover] = await Promise.all([outline(course), loadPicture(coverUrl(course), 1400)]);
  const l = labelsFor(course);
  const FULL = 600;
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const thin = { style: BorderStyle.SINGLE, size: 4, color: 'DDDDDA' };
  const run = (r: Run, extra: any = {}) => new TextRun({ text: r.text, bold: r.bold, italics: r.italic, ...(r.code ? { font: 'Consolas' } : {}), ...extra });
  const image = (p: { bytes: Uint8Array; w: number; h: number }, width: number) => { const k = Math.min(width / p.w, 420 / p.h); return new ImageRun({ type: 'jpg', data: p.bytes, transformation: { width: Math.round(p.w * k), height: Math.round(p.h * k) } }); };

  const make = (p: Piece): any[] => {
    if (p.k === 'h') return [new Paragraph({ text: p.text, heading: HeadingLevel.HEADING_3, keepNext: true, spacing: { before: 240, after: 100 } })];
    if (p.k === 'p') return [new Paragraph({ children: p.runs.map((r) => run(r, p.dim ? { color: '686868' } : {})), spacing: { after: 160, line: 310 } })];
    if (p.k === 'li') return [new Paragraph({ children: [...(p.mark ? [new TextRun({ text: `${p.mark}\t`, bold: p.mark !== '•' })] : []), ...p.runs.map((r) => run(r))], indent: { left: 400 + p.depth * 320, hanging: p.mark ? 400 : 0 }, tabStops: [{ type: 'left', position: 400 + p.depth * 320 }], spacing: { after: 90, line: 300 } })];
    if (p.k === 'code') return [new Paragraph({ children: p.text.split('\n').map((t, i) => new TextRun({ text: t, font: 'Consolas', size: 19, break: i ? 1 : 0 })), shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F0' }, spacing: { before: 80, after: 200 } })];
    if (p.k === 'img') return [new Paragraph({ children: [image(p.pic, FULL)], alignment: AlignmentType.CENTER, keepNext: !!p.caption, spacing: { before: 160, after: 80 } }), ...(p.caption ? [new Paragraph({ children: [new TextRun({ text: p.caption, color: '686868', size: 19 })], spacing: { after: 220 } })] : [])];
    if (p.k === 'bars') return [...(p.title ? make({ k: 'h', text: p.title }) : []), ...make({ k: 'table', head: [], rows: p.items.map((i) => [i.label, `${i.value.toLocaleString(course.language === 'en' ? 'en-GB' : 'fr-FR')} ${p.unit}`]) }), ...(p.note ? make({ k: 'p', dim: true, runs: [{ text: p.note }] }) : [])];
    if (p.k === 'table') {
      const rows = [...(p.head.length ? [p.head] : []), ...p.rows];
      return [new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: rows.map((r, i) => {
          const head = !!p.head.length && !i;
          return new TableRow({ tableHeader: head, cantSplit: true, children: r.map((c) => new TableCell({
            borders: { top: none, left: none, right: none, bottom: thin }, margins: { top: 90, bottom: 90, left: 140, right: 140 },
            ...(head ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: '101010' } } : {}),
            children: [new Paragraph({ children: [new TextRun({ text: c, bold: head, color: head ? 'FFFFFF' : '101010', size: 21 })] })],
          })) });
        }),
      }), new Paragraph({ text: '', spacing: { after: 140 } })];
    }
    const edge = p.tone === 'plain' ? thin : none;
    return [new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: [new TableCell({
        borders: { top: edge, left: edge, right: edge, bottom: edge }, margins: { top: 200, bottom: 120, left: 260, right: 260 },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: p.tone === 'warning' ? 'E2E2E0' : p.tone === 'idea' ? 'F2F2F0' : 'FFFFFF' },
        children: [new Paragraph({ children: [new TextRun({ text: p.title, bold: true, size: 24 })], spacing: { after: 120 } }), ...p.body.flatMap(make)],
      })] })],
    }), new Paragraph({ text: '', spacing: { after: 140 } })];
  };

  const body: any[] = [];
  if (cover) body.push(new Paragraph({ children: [image(cover, FULL)], spacing: { after: 300 } }));
  body.push(new Paragraph({ text: course.title, heading: HeadingLevel.TITLE }));
  if (course.description) body.push(new Paragraph({ children: [new TextRun({ text: course.description, size: 26, color: '444444' })], spacing: { after: 200, line: 330 } }));
  body.push(new Paragraph({ children: [new TextRun({ text: [course.author, course.category].filter(Boolean).join('  ·  '), color: '686868', size: 20 })], spacing: { after: 400 } }));
  body.push(new Paragraph({ children: [new TextRun({ text: l.contents, bold: true, size: 32 })], spacing: { before: 200, after: 160 } }));
  let n = 0;
  mods.forEach((m) => {
    if (mods.length > 1) body.push(new Paragraph({ children: [new TextRun({ text: m.title, bold: true })], spacing: { before: 140, after: 60 } }));
    m.lessons.forEach((x) => body.push(...make({ k: 'li', mark: `${++n}.`, depth: 0, runs: [{ text: x.title }] })));
  });
  mods.forEach((m) => {
    if (mods.length > 1) body.push(new Paragraph({ text: m.title, heading: HeadingLevel.HEADING_1, pageBreakBefore: true }));
    m.lessons.forEach((x, i) => {
      body.push(new Paragraph({ text: x.title, heading: HeadingLevel.HEADING_2, pageBreakBefore: mods.length === 1 || i > 0 }));
      body.push(...x.pieces.flatMap(make));
    });
  });

  const style = (id: string, name: string, size: number, before: number, after: number) => ({ id, name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size, bold: true, color: '101010', font: 'Calibri' }, paragraph: { spacing: { before, after } } });
  return Packer.toBlob(new Document({
    creator: 'Blackmind', title: course.title,
    styles: {
      default: { document: { run: { font: 'Calibri', size: 23, color: '101010' } } },
      paragraphStyles: [style('Title', 'Title', 60, 0, 160), style('Heading1', 'Heading 1', 44, 0, 200), style('Heading2', 'Heading 2', 34, 320, 180), style('Heading3', 'Heading 3', 27, 240, 100)],
    },
    sections: [{
      properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], color: '686868', size: 17 })] })] }) },
      children: body,
    }],
  }));
};

export const exportCourseDocx = async (course: Course): Promise<void> => {
  const url = URL.createObjectURL(await buildCourseDocxBlob(course));
  Object.assign(document.createElement('a'), { href: url, download: `${slugify(course.title)}.docx` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
