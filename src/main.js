import { openReview } from "./review";
import { t, locale, setLocale, preference, remember } from "./i18n";
import "@fontsource/lato/latin-400.css";
import "@fontsource/lato/latin-700.css";
import { devices } from "./devices";
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/lora/latin-400-italic.css";
import "./style.css";
import {
  createIcons,
  Sparkles,
  Moon,
  Sun,
  Download,
  FolderOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  FilePlus2,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  List,
  Quote,
  Maximize2,
  Eye,
  FileText,
  Ellipsis,
  CloudCheck,
  X,
} from "lucide";
import { get, set } from "idb-keyval";
import { createBook, openBook, escapeText } from "./book";
import { sample } from "./sample";

const $ = (id) => document.getElementById(id);
const icons = () =>
  createIcons({
    icons: {
      Sparkles,
      Moon,
      Sun,
      Download,
      FolderOpen,
      ChevronDown,
      ChevronLeft,
      ChevronRight,
      Pencil,
      Plus,
      FilePlus2,
      SlidersHorizontal,
      Undo2,
      Redo2,
      Bold,
      Italic,
      Underline,
      AlignLeft,
      List,
      Quote,
      Maximize2,
      Eye,
      FileText,
      Ellipsis,
      CloudCheck,
      X,
    },
  });
const editor = $("editor"),
  main = document.querySelector("main"),
  frame = document.querySelector("iframe"),
  stage = $("stage");
const dialog = document.querySelector("dialog"),
  form = document.querySelector("form");
let book,
  index = 0,
  page = 0,
  total = 1,
  size = 19,
  font = "Georgia",
  saveTimer,
  previewTimer,
  toastTimer,
  version = 0;
const chapter = () => book.chapters[index];
function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4500);
}
let status = "Saving…";
function showStatus(message) {
  status = message;
  $("saved").textContent = t(message);
  if (message === "Saved locally") {
    $("saved").insertAdjacentHTML(
      "afterbegin",
      '<i data-lucide="cloud-check"></i>',
    );
    icons();
  }
}
function saveSoon() {
  const id = ++version;
  showStatus("Saving…");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await set("draft", book.save());
      if (version === id) {
        showStatus("Saved locally");
      }
    } catch {
      if (version === id) showStatus("Save failed • Export your EPUB");
    }
  }, 450);
}
function stats() {
  const s = editor.innerText.trim();
  $("words").textContent = (s ? s.split(/\s+/).length : 0) + " " + t("words");
  $("chars").textContent = s.length + " " + t("characters");
}
function list() {
  $("filename").textContent = book.get("title") + ".epub";
  $("title").textContent = book.get("title");
  $("author").textContent = book.get("creator") || t("Add author");
  if (book.cover) $("cover").src = book.url(book.cover);
  else $("cover").removeAttribute("src");
  $("chapters").innerHTML = book.chapters
    .map(
      (ch, i) =>
        `<div class="entry ${i === index ? "active" : ""}"><button><i data-lucide="file-text"></i><span>${escapeText(ch.title)}</span></button><button title="${t("Chapter options")} ${i + 1}"><i data-lucide="ellipsis"></i></button></div>`,
    )
    .join("");
  Array.from($("chapters").children).forEach((row, i) => {
    row.firstChild.onclick = () => {
      select(i);
      tab("edit");
    };
    row.lastChild.onclick = () => manage(i);
  });
  icons();
}
function select(i) {
  index = i;
  page = 0;
  list();
  $("chapterNo").textContent =
    t("Chapter") + " " + String(i + 1).padStart(2, "0");
  editor.lang = book.get("language") || "und";
  editor.innerHTML = book.render(chapter());
  editor.parentNode.scrollTop = 0;
  stats();
  preview();
}
function activate(b) {
  book?.dispose();
  book = b;
  select(0);
  tab("edit");
  saveSoon();
}
function tab(name) {
  main.dataset.tab = name;
  document
    .querySelectorAll("nav button")
    .forEach((b) =>
      b.classList.toggle("active", b.id.toLowerCase() === "show" + name),
    );
  requestAnimationFrame(() => {
    if (stage.clientWidth) preview();
    stats();
  });
}
for (const name of ["Book", "Edit", "Preview"])
  $("show" + name).onclick = () => tab(name.toLowerCase());
$("focus").onclick = () => main.classList.toggle("focus");
function deviceOptions() {
  const selected = $("device").value || preference("device", devices[0].name);
  $("device").replaceChildren(
    ...devices.map(({ name }) => new Option(t(name), name)),
  );
  if (devices.some((d) => d.name === selected)) $("device").value = selected;
}
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme").title = t(
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
  );
}
function translate() {
  setLocale($("locale").value);
  deviceOptions();
  applyTheme(document.documentElement.dataset.theme);
  $("open").title = t("Open EPUB");
  editor.dataset.placeholder = t("Start writing…");
  if (!book) return;
  list();
  $("chapterNo").textContent =
    t("Chapter") + " " + String(index + 1).padStart(2, "0");
  stats();
  paginate();
  showStatus(status);
}
$("theme").onclick = () => {
  const theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(theme);
  remember("theme", theme);
};
$("locale").value = locale;
$("locale").onchange = () => {
  translate();
  remember("locale", locale);
};
applyTheme(
  preference(
    "theme",
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  ),
);
translate();
function fit() {
  const { width: w, height: h } = devices[$("device").selectedIndex];
  $("reader").style.transform =
    "scale(" +
    Math.min(
      (stage.clientWidth - 50) / (w + 46),
      (stage.clientHeight - 46) / (h + 82),
      1.2,
    ) +
    ")";
}
new ResizeObserver(fit).observe(stage);
function paginate() {
  const d = frame.contentDocument;
  if (!d.body || !frame.clientWidth) return;
  const step = frame.clientWidth;
  total = Math.max(1, Math.round(d.body.scrollWidth / step));
  page = Math.min(Math.max(0, page), total - 1);
  d.body.style.transform = "translateX(" + -page * step + "px)";
  $("page").textContent =
    t("Page") + " " + (page + 1) + " " + t("of") + " " + total;
  $("prev").disabled = !page && !index;
  $("next").disabled = page === total - 1 && index === book.chapters.length - 1;
}
function preview() {
  const { width: w, height: h } = devices[$("device").selectedIndex];
  frame.width = w;
  frame.height = h;
  const device = devices[$("device").selectedIndex];
  $("brand").textContent = device.brand || "kindle";
  frame.style.filter = device.color ? "saturate(.68)" : "grayscale(1)";
  const d = frame.contentDocument;
  if (!stage.clientWidth) return;
  d.body.style.cssText = "";
  d.head.replaceChildren();
  const style = d.createElement("style");
  style.textContent = `html{background:#faf9f3;overflow:hidden}body{margin:6%;font:${size}px/1.55 ${font},serif;color:#262522}h1{font-size:1.85em;margin:.5em 0 .75em;line-height:1.15}blockquote{font-style:italic;margin:1em 1.3em}img{max-width:100%;max-height:80vh}
 ${book.styles(chapter())}
 ${book.layout()}
 body{overflow-wrap:anywhere;column-fill:auto;column-count:1;box-sizing:border-box}body,body *{font-family:${font},serif!important}`;
  d.head.append(style);
  d.body.innerHTML = book.render(chapter());
  const css = frame.contentWindow.getComputedStyle(d.body);
  const gap = parseFloat(css.marginLeft) + parseFloat(css.marginRight) || 0;
  const vertical =
    parseFloat(css.marginTop) + parseFloat(css.marginBottom) || 0;
  d.body.style.height = Math.max(100, h - vertical) + "px";
  d.body.style.columnGap = gap + "px";
  d.body.style.fontSize = size + "px";
  d.onclick = (e) => e.preventDefault();
  for (const img of d.images) img.onload = paginate;
  fit();
  paginate();
}
$("device").onchange = () => {
  remember("device", $("device").value);
  page = 0;
  preview();
};
$("prev").onclick = () => {
  if (page === 0 && index) {
    select(index - 1);
    page = total;
  } else page--;
  paginate();
};
$("next").onclick = () => {
  if (page === total - 1 && index < book.chapters.length - 1) select(index + 1);
  else page++;
  paginate();
};
editor.oninput = () => {
  book.edit(chapter(), editor.innerHTML);
  stats();
  saveSoon();
  clearTimeout(previewTimer);
  previewTimer = setTimeout(preview, 110);
};
editor.onpaste = (e) => {
  e.preventDefault();
  document.execCommand(
    "insertText",
    false,
    e.clipboardData.getData("text/plain"),
  );
};
editor.addEventListener("click", (e) => {
  if (e.target.closest("a")) e.preventDefault();
});
editor.ondrop = (e) => e.preventDefault();
function command(cmd, value) {
  editor.focus();
  document.execCommand(cmd, false, value);
}
document.querySelectorAll("[data-cmd]").forEach((b) => {
  b.onmousedown = (e) => e.preventDefault();
  b.onclick = () => command(b.dataset.cmd);
});
$("format").onchange = (e) => command("formatBlock", e.target.value);
$("quote").onclick = () => command("formatBlock", "blockquote");
document.onselectionchange = () => {
  const n = getSelection().anchorNode;
  if (!editor.contains(n)) return;
  $("format").value =
    (n.nodeType === 1 ? n : n.parentElement).closest("h1,h2,h3")?.localName ||
    "p";
  for (const cmd of ["bold", "italic", "underline"])
    document
      .querySelector("[data-cmd=" + cmd + "]")
      .classList.toggle("on", document.queryCommandState(cmd));
};
function modal(title, content, submit, callback) {
  form.innerHTML = `<div class="row"><h2 id="modalTitle">${title}</h2><button type="button" title="${t("Close")}" id="close"><i data-lucide="x"></i></button></div>${content}${submit ? '<button class="primary">' + submit + "</button>" : ""}`;
  dialog.setAttribute("aria-labelledby", "modalTitle");
  $("close").onclick = () => dialog.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    dialog.close();
    callback?.();
  };
  icons();
  dialog.showModal();
}
const field = (label, id, value) =>
  `<label>${label}<input required pattern=".*\\S.*" id="${id}" value="${escapeText(value)}"></label>`;
const slider = (label, id, min, max, step, value) =>
  `<label>${label} <output>${value}</output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
form.oninput = (e) => {
  if (e.target.type === "range")
    e.target.previousElementSibling.value = e.target.value;
};
$("align").onclick = () => {
  const range = getSelection().rangeCount
    ? getSelection().getRangeAt(0).cloneRange()
    : null;
  modal(
    t("Alignment"),
    [t("Left"), t("Center"), t("Right"), t("Justify")]
      .map(
        (s, i) => '<button type="button" id="al' + i + '">' + s + "</button>",
      )
      .join(""),
  );
  ["Left", "Center", "Right", "Full"].forEach(
    (key, i) =>
      ($("al" + i).onclick = () => {
        dialog.close();
        if (range) {
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        }
        command("justify" + key);
      }),
  );
};
$("layout").onclick = () => {
  const { margin = 6, line = 1.55, indent = 0 } = book.style || {};
  modal(
    t("Book layout"),
    slider(t("Margins (%)"), "margin", 0, 15, 1, margin) +
      slider(t("Line spacing"), "line", 1, 2.5, 0.05, line) +
      slider(t("Indent (em)"), "indent", 0, 4, 0.25, indent) +
      "<p>" +
      t(
        "Applies to all chapters and the exported EPUB. Check the result in the preview.",
      ) +
      "</p>",
    t("Apply"),
    () => {
      book.style = {
        margin: +$("margin").value,
        line: +$("line").value,
        indent: +$("indent").value,
      };
      preview();
      saveSoon();
      if (innerWidth <= 760) tab("preview");
    },
  );
};
$("type").onclick = () => {
  modal(
    t("Reading simulation"),
    slider(t("Font size"), "size", 14, 32, 1, size) +
      "<label>" +
      t("Font") +
      '<select id="font"><option value="Georgia">' +
      t("Serif") +
      '</option><option value="Arial">' +
      t("Sans serif") +
      "</option></select></label><p>" +
      t(
        "This preview is an estimate. Devices and KDP conversion may change pagination. These settings only affect the preview.",
      ) +
      "</p>",
    t("Apply"),
    () => {
      font = $("font").value;
      size = +$("size").value;
      preview();
    },
  );
  $("font").value = font;
};
function metadata(fresh) {
  modal(
    fresh ? t("New book") : t("Book details"),
    field(t("Title"), "bookTitle", fresh ? "" : book.get("title")) +
      field(t("Author"), "writer", fresh ? "" : book.get("creator")) +
      field(t("Language"), "lang", fresh ? locale : book.get("language")) +
      "<label>" +
      t("Cover (JPG or PNG)") +
      '<input type="file" id="coverFile" accept="image/jpeg,image/png"></label>' +
      (fresh
        ? "<p>" +
          t(
            "The new book will replace your local draft. Export your current book first.",
          ) +
          "</p>"
        : ""),
    fresh ? t("Create book") : t("Save"),
    async () => {
      const values = ["bookTitle", "writer", "lang"].map((id) =>
        $(id).value.trim(),
      );
      const target = fresh ? createBook(...values) : book;
      const file = $("coverFile").files[0];
      if (file) {
        try {
          if (
            !["image/jpeg", "image/png"].includes(file.type) ||
            file.size > 15000000
          )
            throw Error();
          const decoded = await createImageBitmap(file);
          decoded.close();
          target.setCover(new Uint8Array(await file.arrayBuffer()), file.type);
        } catch {
          toast(t("Invalid cover. Choose a JPG or PNG up to 15 MB."));
          return;
        }
      }
      if (fresh) activate(target);
      else {
        ["title", "creator", "language"].forEach((key, i) =>
          book.set(key, values[i]),
        );
        list();
        saveSoon();
      }
    },
  );
}
$("new").onclick = () => metadata(true);
$("details").onclick = () => metadata(false);
$("fileMenu").onclick = () => {
  modal(
    t("Book"),
    '<button id="editDetails" type="button">' +
      t("Book details") +
      '</button><button type="button" id="start">' +
      t("New book") +
      "</button>",
  );
  $("editDetails").onclick = () => metadata(false);
  $("start").onclick = () => metadata(true);
};
function manage(i) {
  const add = i === undefined;
  const ch = book.chapters[i];
  modal(
    add ? t("Add chapter") : t("Edit chapter"),
    field(
      t("Title in contents"),
      "name",
      ch?.title ||
        t("Chapter", book.get("language")) + " " + (book.chapters.length + 1),
    ) +
      (add
        ? ""
        : `<label>${t("Position")}<input id="position" required type="number" min="1" max="${book.chapters.length}" value="${i + 1}"></label>${book.chapters.length > 1 ? '<button type="button" class="danger" id="remove">' + t("Delete chapter") + "</button>" : ""}`) +
      "<p>" +
      t(
        "Changing the structure rebuilds the table of contents with one entry per reading file.",
      ) +
      "</p>",
    add ? t("Add") : t("Save"),
    () => {
      const name = $("name").value.trim();
      if (add) {
        book.add(name);
        select(book.chapters.length - 1);
      } else {
        const h = ch.body.querySelector("h1");
        if (h?.textContent === ch.title && ch.title !== name)
          h.textContent = name;
        ch.title = name;
        const docTitle = ch.doc.querySelector("title");
        if (docTitle) docTitle.textContent = name;
        const pos = +$("position").value - 1;
        book.chapters.splice(i, 1);
        book.chapters.splice(pos, 0, ch);
        book.chapters.forEach((c) => book.spine.append(c.ref));
        book.changed = true;
        select(pos);
      }
      tab("edit");
      saveSoon();
    },
  );
  if ($("remove"))
    $("remove").onclick = () =>
      modal(
        t("Delete chapter?"),
        "<p>" +
          t(
            "This removes the chapter from the reading order and table of contents.",
          ) +
          "</p>",
        t("Confirm deletion"),
        () => {
          ch.ref.remove();
          book.chapters.splice(i, 1);
          if (!book.tocs.some((t) => t.file === ch.file)) {
            ch.item.remove();
            delete book.files[ch.file];
          }
          book.changed = true;
          select(Math.min(i, book.chapters.length - 1));
          saveSoon();
        },
      );
}
$("add").onclick = () => manage();
$("open").onclick = () => $("upload").click();
$("upload").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 100000000) throw Error(t("File exceeds 100 MB."));
    const b = openBook(new Uint8Array(await file.arrayBuffer()));
    modal(
      t("Open EPUB?"),
      "<p>" +
        escapeText(b.get("title")) +
        " " +
        t("will replace your local draft. Export your current book first.") +
        "</p>",
      t("Open book"),
      () => activate(b),
    );
  } catch (err) {
    toast(t("Could not open EPUB.") + " " + err.message);
  }
};
$("review").onclick = () => openReview(book, index, download);
$("export").onclick = () => download(book.save(), $("filename").textContent);
function download(bytes, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([bytes], { type: "application/epub+zip" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    if (!document.querySelector("dialog[open]")) $("export").click();
  }
};
async function init() {
  try {
    const bytes = await get("draft");
    activate(bytes ? openBook(bytes) : sample());
  } catch (err) {
    console.error(err);
    book = sample();
    select(0);
    tab("edit");
    toast(t("Could not restore the draft. Showing the sample book."));
  }
}
init();
