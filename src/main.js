import "@fontsource-variable/inter/index.css";
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/lora/latin-400-italic.css";
import "./style.css";
import {
  createIcons,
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
function saveSoon() {
  const id = ++version;
  $("saved").textContent = "Salvando…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await set("draft", book.save());
      if (version === id) {
        $("saved").innerHTML =
          '<i data-lucide="cloud-check"></i> Salvo localmente';
        icons();
      }
    } catch {
      if (version === id)
        $("saved").textContent = "Falha ao salvar • Exporte o EPUB";
    }
  }, 450);
}
function stats() {
  const s = editor.innerText.trim();
  $("words").textContent = (s ? s.split(/\s+/).length : 0) + " palavras";
  $("chars").textContent = s.length + " caracteres";
}
function list() {
  $("filename").textContent = book.get("title") + ".epub";
  $("title").textContent = book.get("title");
  $("author").textContent = book.get("creator") || "Adicionar autor";
  if (book.cover) $("cover").src = book.url(book.cover);
  else $("cover").removeAttribute("src");
  $("chapters").innerHTML = book.chapters
    .map(
      (ch, i) =>
        `<div class="entry ${i === index ? "active" : ""}"><button><i data-lucide="file-text"></i><span>${escapeText(ch.title)}</span></button><button title="Opções do capítulo ${i + 1}"><i data-lucide="ellipsis"></i></button></div>`,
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
  $("chapterNo").textContent = "Capítulo " + String(i + 1).padStart(2, "0");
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
const profiles = [
  [440, 586],
  [387, 516],
  [400, 533],
  [466, 619],
];
function fit() {
  const [w, h] = profiles[$("device").selectedIndex];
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
  $("page").textContent = "Página " + (page + 1) + " de " + total;
  $("prev").disabled = !page && !index;
  $("next").disabled = page === total - 1 && index === book.chapters.length - 1;
}
function preview() {
  const [w, h] = profiles[$("device").selectedIndex];
  frame.width = w;
  frame.height = h;
  $("brand").textContent = $("device").selectedIndex < 2 ? "kindle" : "kobo";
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
  form.innerHTML = `<div class="row"><h2 id="modalTitle">${title}</h2><button type="button" title="Fechar" id="close"><i data-lucide="x"></i></button></div>${content}${submit ? '<button class="primary">' + submit + "</button>" : ""}`;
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
    "Alinhamento",
    ["Esquerda", "Centralizado", "Direita", "Justificado"]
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
    "Layout do livro",
    slider("Margens (%)", "margin", 0, 15, 1, margin) +
      slider("Entrelinhas", "line", 1, 2.5, 0.05, line) +
      slider("Recuo (em)", "indent", 0, 4, 0.25, indent) +
      "<p>Aplica a todos os capítulos e ao EPUB exportado. Confira o resultado na prévia.</p>",
    "Aplicar",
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
    "Simulação de leitura",
    slider("Tamanho da fonte", "size", 14, 32, 1, size) +
      '<label>Fonte<select id="font"><option value="Georgia">Serifada</option><option value="Arial">Sem serifa</option></select></label><p>Estimativa visual. O aparelho e a conversão do KDP podem alterar a paginação. Estes ajustes afetam só a prévia.</p>',
    "Aplicar",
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
    fresh ? "Novo livro" : "Dados do livro",
    field("Título", "bookTitle", fresh ? "" : book.get("title")) +
      field("Autor", "writer", fresh ? "" : book.get("creator")) +
      field("Idioma", "lang", fresh ? "pt-BR" : book.get("language")) +
      '<label>Capa (JPG ou PNG)<input type="file" id="coverFile" accept="image/jpeg,image/png"></label>' +
      (fresh
        ? "<p>O novo livro substituirá o rascunho local. Exporte o atual antes de continuar.</p>"
        : ""),
    fresh ? "Criar livro" : "Salvar",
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
          toast("Capa inválida. Escolha uma imagem JPG ou PNG de até 15 MB.");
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
    "Livro",
    '<button id="editDetails" type="button">Dados do livro</button><button type="button" id="start">Novo livro</button>',
  );
  $("editDetails").onclick = () => metadata(false);
  $("start").onclick = () => metadata(true);
};
function manage(i) {
  const add = i === undefined;
  const ch = book.chapters[i];
  modal(
    add ? "Adicionar capítulo" : "Editar capítulo",
    field(
      "Título no sumário",
      "name",
      ch?.title || "Capítulo " + (book.chapters.length + 1),
    ) +
      (add
        ? ""
        : `<label>Posição<input id="position" required type="number" min="1" max="${book.chapters.length}" value="${i + 1}"></label>${book.chapters.length > 1 ? '<button type="button" class="danger" id="remove">Excluir capítulo</button>' : ""}`) +
      "<p>Alterar a estrutura recria o sumário com uma entrada por arquivo de leitura.</p>",
    add ? "Adicionar" : "Salvar",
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
        "Excluir capítulo?",
        "<p>O capítulo sairá da sequência de leitura e do sumário.</p>",
        "Confirmar exclusão",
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
$("open").title = "Abrir EPUB";
$("open").onclick = () => $("upload").click();
$("upload").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 100000000) throw Error("Arquivo maior que 100 MB.");
    const b = openBook(new Uint8Array(await file.arrayBuffer()));
    modal(
      "Abrir EPUB?",
      "<p>" +
        escapeText(b.get("title")) +
        " substituirá o rascunho local. Exporte o atual antes de continuar.</p>",
      "Abrir livro",
      () => activate(b),
    );
  } catch (err) {
    toast("Não foi possível abrir o EPUB. " + err.message);
  }
};
$("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([book.save()], { type: "application/epub+zip" }),
  );
  link.download = $("filename").textContent;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    $("export").click();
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
    toast("Falha ao recuperar rascunho. Exibindo exemplo.");
  }
}
init();
