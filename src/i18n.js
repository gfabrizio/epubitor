import portuguese from "./pt-BR.json";

export function preference(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}
export function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Preferences remain available in memory. */
  }
}
export let locale = preference("locale", "en") === "pt-BR" ? "pt-BR" : "en";
export function t(text, language = locale) {
  return /^pt(-|$)/i.test(language) ? (portuguese[text] ?? text) : text;
}

// Capture only the static interface, before any manuscript is loaded.
const labels = [];
const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  const text = node.data.trim();
  if (Object.hasOwn(portuguese, text)) labels.push(() => (node.data = t(text)));
}
for (const node of document.querySelectorAll("[title],[aria-label]")) {
  for (const attr of ["title", "aria-label"]) {
    const text = node.getAttribute(attr);
    if (text) labels.push(() => node.setAttribute(attr, t(text)));
  }
}
export function setLocale(language) {
  locale = language;
  document.documentElement.lang = language;
  labels.forEach((update) => update());
}
