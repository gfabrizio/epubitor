import { openBook } from "./book";
import { t } from "./i18n";

export const prompts = {
  en: `Review the manuscript for publication as a reflowable EPUB on Kindle and Kobo. Check grammar, spelling, punctuation, agreement, dialogue, repeated words, capitalization and consistency. Preserve the author's voice, intentional dialect, names, meaning, and the original language. Explain each correction in English.

Check margins, first-line indentation and line spacing for readability on small screens. Consider chapter order, heading consistency, table of contents, title, author, language, cover presence and missing image descriptions. Flag issues that need manual checks before KDP publication, including links, page breaks and accessibility. Avoid unnecessary changes or fixed print-layout rules. Distinguish observed problems from recommendations.`,
  "pt-BR": `Revise o manuscrito para publicação como EPUB de texto fluido em Kindle e Kobo. Confira gramática, ortografia, pontuação, regência, concordância, diálogos, repetições, maiúsculas e consistência. Preserve a voz do autor, variações linguísticas intencionais, nomes, sentido e idioma original. Explique cada correção em português brasileiro.

Avalie margens, recuo da primeira linha e entrelinhas para leitura em telas pequenas. Considere a ordem dos capítulos, os títulos, o sumário, os metadados, o idioma, a presença de capa e a falta de descrições de imagens. Aponte o que requer conferência manual antes da publicação no KDP, incluindo links, quebras e acessibilidade. Evite mudanças desnecessárias e regras próprias da impressão. Diferencie problemas observados de recomendações.`,
};
const ranges = {
  margin: [0, 15, "%"],
  line: [1, 2.5, ""],
  indent: [0, 4, " em"],
};
const layoutNames = {
  margin: "Margins",
  line: "Line spacing",
  indent: "Indent",
};
const safeText = (s) =>
  typeof s === "string" &&
  s.trim() &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(s);

// Extract layout declarations without sharing other CSS, asset URLs or font data.
function layoutHints(book, chapter) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(book.styles(chapter));
  const hints = new Set();
  function read(style, element) {
    for (const property of [
      "margin",
      "margin-left",
      "margin-right",
      "margin-top",
      "margin-bottom",
      "line-height",
      "text-indent",
    ]) {
      const value = style.getPropertyValue(property);
      if (value && /^[a-z0-9.% +()-]{1,60}$/i.test(value))
        hints.add(element + " " + property + ": " + value);
    }
  }
  for (const rule of sheet.cssRules) {
    if (rule.selectorText && rule.style)
      read(rule.style, rule.selectorText.slice(0, 50));
    if (hints.size >= 10) break;
  }
  for (const node of [
    chapter.body,
    ...chapter.body.querySelectorAll("[style]"),
  ]) {
    if (node.style) read(node.style, node.localName);
    if (hints.size >= 10) break;
  }
  return [...hints].slice(0, 10);
}

// Only send text and selected publication facts. Keep XML nodes on the client.
export function snapshot(bytes, index) {
  const copy = openBook(bytes);
  const nodes = [],
    batches = [];
  const chapters = copy.chapters.map((ch, i) => ({
    title: ch.title.slice(0, 160),
    number: i + 1,
  }));
  const context = {
    title: copy.get("title"),
    author: copy.get("creator"),
    language: copy.get("language"),
    cover: !!copy.cover,
    layout: copy.style ?? null,
    chapterCount: chapters.length,
  };
  let batch,
    used = 0;
  copy.chapters.forEach((ch, i) => {
    if (index !== null && i !== index) return;
    let hints;
    const walker = ch.doc.createTreeWalker(ch.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (
        !node.data.trim() ||
        node.parentElement.closest("script,style,svg,math,nav")
      )
        continue;
      for (let start = 0; start < node.length;) {
        let end = Math.min(start + 5000, node.length);
        if (end < node.length && /[\ud800-\udbff]/.test(node.data[end - 1]))
          end--;
        const text = node.data.slice(start, end);
        if (
          !batch ||
          used + text.length > 10000 ||
          batch.segments.length >= 150 ||
          (batch.chapters.length >= 12 &&
            batch.chapters.at(-1)?.number !== i + 1)
        ) {
          batch = {
            ...context,
            allowLayout: !batches.length,
            segments: [],
            chapters: [],
          };
          batches.push(batch);
          used = 0;
        }
        if (batch.chapters.at(-1)?.number !== i + 1) {
          hints ??= layoutHints(copy, ch);
          batch.chapters.push({
            ...chapters[i],
            cssHints: hints,
            imagesWithoutAlt: ch.body.querySelectorAll("img:not([alt])").length,
            headings: ch.body.querySelectorAll("h1,h2,h3").length,
          });
        }
        batch.segments.push({
          id: nodes.length,
          chapter: i + 1,
          tag: node.parentElement.localName,
          text,
        });
        nodes.push({ node, start, chapter: ch.title });
        used += text.length;
        start = end;
      }
    }
  });
  copy.dispose();
  return { copy, nodes, batches };
}

export function validateSuggestions({ nodes, copy }, batch, result) {
  const changes = [],
    notes = result.notes.filter(safeText);
  let skipped = 0;
  for (const edit of result.edits) {
    const segment = batch.segments.find((s) => s.id === edit?.id);
    const { before, after, reason } = edit ?? {};
    if (
      !segment ||
      !safeText(before) ||
      !safeText(after) ||
      !safeText(reason) ||
      before === after ||
      after.length > 6000 ||
      /[<>]/.test(after)
    ) {
      skipped++;
      continue;
    }
    const at = segment.text.indexOf(before);
    const { node, start, chapter } = nodes[segment.id];
    const from = start + at,
      to = from + before.length;
    if (
      at < 0 ||
      at !== segment.text.lastIndexOf(before) ||
      changes.some((c) => c.node === node && c.from < to && c.to > from)
    ) {
      skipped++;
      continue;
    }
    changes.push({ node, chapter, before, after, reason, from, to });
  }
  for (const item of result.layout) {
    const { field, value, reason } = item ?? {};
    if (
      !batch.allowLayout ||
      typeof field !== "string" ||
      !Object.hasOwn(ranges, field) ||
      !Number.isFinite(value) ||
      !safeText(reason) ||
      changes.some((c) => c.field === field)
    ) {
      skipped++;
      continue;
    }
    const [min, max, unit] = ranges[field];
    if (value < min || value > max) {
      skipped++;
      continue;
    }
    if (copy.style?.[field] === value) continue;
    changes.push({
      field,
      value,
      chapter: t(layoutNames[field]),
      before:
        copy.style?.[field] != null
          ? copy.style[field] + unit
          : t("Original CSS"),
      after: value + unit,
      reason,
    });
  }
  return { changes, notes, skipped };
}

export function exportChanges(copy, changes) {
  // The caller discards this private copy after one export.
  for (const c of [...changes].sort((a, b) => (b.from ?? 0) - (a.from ?? 0))) {
    if (c.field) copy.style = { ...copy.style, [c.field]: c.value };
    else c.node.replaceData(c.from, c.to - c.from, c.after);
  }
  return copy.save();
}
