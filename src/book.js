import { t } from "./i18n";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import DOMPurify from "dompurify";

const htmlNS = "http://www.w3.org/1999/xhtml",
  dc = "http://purl.org/dc/elements/1.1/";
const xml = (s) => {
  const d = new DOMParser().parseFromString(s, "application/xml");
  if (d.querySelector("parsererror")) throw Error(t("Invalid XML in book."));
  return d;
};
const serialize = (node) => new XMLSerializer().serializeToString(node);
const all = (el, name) => Array.from(el.getElementsByTagNameNS("*", name));
const first = (el, name) => all(el, name)[0];
export const escapeText = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function path(base, href) {
  const u = new URL(href, "https://book.invalid/" + base);
  return u.origin === "https://book.invalid"
    ? decodeURIComponent(u.pathname.slice(1))
    : null;
}
function relative(base, file) {
  const dirs = base.split("/").slice(0, -1),
    parts = file.split("/");
  while (dirs.length && dirs[0] === parts[0]) {
    dirs.shift();
    parts.shift();
  }
  return "../".repeat(dirs.length) + parts.map(encodeURIComponent).join("/");
}
function page(title, body, lang) {
  return xml(
    `<html xmlns="${htmlNS}" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeText(lang)}"><head><title>${escapeText(title)}</title></head><body>${body}</body></html>`,
  );
}
export function clean(s) {
  return DOMPurify.sanitize(s, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      "style",
      "form",
      "input",
      "button",
      "audio",
      "video",
      "source",
      "link",
      "meta",
      "object",
      "iframe",
      "base",
    ],
    FORBID_ATTR: [
      "srcset",
      "background",
      "ping",
      "autofocus",
      "contenteditable",
    ],
    ADD_ATTR: ["epub:type"],
    SANITIZE_NAMED_PROPS: false,
  });
}
export function createBook(title, author, lang = "en") {
  const files = {
    "META-INF/container.xml": strToU8(
      '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
    "EPUB/book.opf": strToU8(
      `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="${dc}"><dc:identifier id="uid">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${escapeText(title)}</dc:title><dc:creator>${escapeText(author)}</dc:creator><dc:language>${escapeText(lang)}</dc:language><meta property="dcterms:modified"/></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/></manifest><spine/></package>`,
    ),
    "EPUB/nav.xhtml": strToU8(
      serialize(
        page(
          t("Contents", lang),
          '<nav epub:type="toc"><h1>' +
            t("Contents", lang) +
            "</h1><ol/></nav>",
          lang,
        ),
      ),
    ),
  };
  const book = new Book(files);
  book.add(t("Chapter", lang) + " 1");
  book.style = { margin: 6, line: 1.55, indent: 0 };
  return book;
}
export function openBook(bytes) {
  let total = 0;
  const files = unzipSync(bytes, {
    filter(entry) {
      if (
        (total += entry.originalSize) > 150000000 ||
        entry.name.split("/").includes("..")
      )
        throw Error(t("File too large or invalid path."));
      return true;
    },
  });
  if (files["META-INF/encryption.xml"])
    throw Error(t("Encrypted content and obfuscated fonts are unsupported."));
  const b = new Book(files);
  if (!b.chapters.length) throw Error(t("No chapters found."));
  return b;
}
export class Book {
  constructor(files) {
    this.files = files;
    this.base = first(
      this.read("META-INF/container.xml"),
      "rootfile",
    ).getAttribute("full-path");
    this.opf = this.read(this.base);
    this.meta = first(this.opf, "metadata");
    this.spine = first(this.opf, "spine");
    this.manifest = first(this.opf, "manifest");
    this.urls = new Map();
    this.tocs = [];
    const items = all(this.manifest, "item");
    const labels = new Map();
    for (const item of items) {
      const file = path(this.base, item.getAttribute("href"));
      const props = item.getAttribute("properties")?.split(/\s+/) || [];
      if (
        props.includes("cover-image") ||
        all(this.meta, "meta").some(
          (m) =>
            m.getAttribute("name") === "cover" &&
            m.getAttribute("content") === item.id,
        )
      )
        this.cover = file;
      const ncx = item.id === this.spine.getAttribute("toc");
      if (!ncx && !props.includes("nav")) continue;
      const doc = this.read(file);
      const root = ncx
        ? first(doc, "navMap")
        : all(doc, "nav").find((el) =>
            el.getAttribute("epub:type")?.includes("toc"),
          );
      if (!root) continue;
      for (const a of all(root, ncx ? "content" : "a")) {
        const target = path(file, a.getAttribute(ncx ? "src" : "href"));
        if (!labels.has(target))
          labels.set(
            target,
            (ncx ? first(a.parentNode, "text") : a)?.textContent.trim(),
          );
      }
      this.tocs.push({ doc, file, root, ncx });
    }
    this.chapters = all(this.spine, "itemref").map((ref) => {
      const item = items.find((i) => i.id === ref.getAttribute("idref"));
      if (item?.getAttribute("media-type") !== "application/xhtml+xml")
        throw Error(t("Reading order must use XHTML."));
      const file = path(this.base, item.getAttribute("href"));
      const doc =
        this.tocs.find((t) => t.file === file)?.doc || this.read(file);
      const body = first(doc, "body");
      if (!body) throw Error(t("Missing chapter body."));
      const title =
        labels.get(file) ||
        first(body, "h1")?.textContent ||
        first(doc, "title")?.textContent ||
        item.id;
      const css = doc.getElementById("epubitor-layout")?.textContent;
      if (css) {
        const style = {};
        for (const [field, property] of Object.entries({
          margin: "margin",
          line: "line-height",
          indent: "text-indent",
        })) {
          const value = css.match(new RegExp(property + ":([0-9.]+)"))?.[1];
          if (value !== undefined) style[field] = Number(value);
        }
        if (Object.keys(style).length) this.style = style;
      }
      return { title, ref, item, file, doc, body };
    });
  }
  read(file) {
    if (!this.files[file])
      throw Error(t("Incomplete EPUB. Missing") + " " + file);
    return xml(strFromU8(this.files[file]));
  }
  get(name) {
    return first(this.meta, name)?.textContent || "";
  }
  set(name, value) {
    let node = first(this.meta, name);
    if (!node)
      node = this.meta.appendChild(this.opf.createElementNS(dc, "dc:" + name));
    node.textContent = value;
  }
  url(file) {
    if (!this.files[file]) return "";
    if (!this.urls.has(file)) {
      const item = all(this.manifest, "item").find(
        (i) => path(this.base, i.getAttribute("href")) === file,
      );
      this.urls.set(
        file,
        URL.createObjectURL(
          new Blob([this.files[file]], {
            type: item?.getAttribute("media-type") || "",
          }),
        ),
      );
    }
    return this.urls.get(file);
  }
  dispose() {
    this.urls.forEach((url) => URL.revokeObjectURL(url));
  }
  insert(file, type, properties = "") {
    const el = this.opf.createElementNS(this.manifest.namespaceURI, "item");
    el.id = "i" + crypto.randomUUID();
    el.setAttribute("href", relative(this.base, file));
    el.setAttribute("media-type", type);
    if (properties) el.setAttribute("properties", properties);
    this.manifest.append(el);
    return el;
  }
  setCover(bytes, type) {
    const old = all(this.manifest, "item").find(
      (item) => path(this.base, item.getAttribute("href")) === this.cover,
    );
    const legacy = all(this.meta, "meta").find(
      (m) => m.getAttribute("name") === "cover",
    );
    if (old?.getAttribute("media-type") === type) {
      URL.revokeObjectURL(this.urls.get(this.cover));
      this.urls.delete(this.cover);
    } else {
      if (old) {
        const props = (old.getAttribute("properties") || "")
          .split(/\s+/)
          .filter((p) => p !== "cover-image")
          .join(" ");
        if (props) old.setAttribute("properties", props);
        else old.removeAttribute("properties");
      }
      this.cover = path(
        this.base,
        crypto.randomUUID() + (type === "image/png" ? ".png" : ".jpg"),
      );
      const v3 = this.opf.documentElement
        .getAttribute("version")
        .startsWith("3");
      const item = this.insert(this.cover, type, v3 ? "cover-image" : "");
      if (legacy || !v3) {
        const meta =
          legacy ||
          this.meta.appendChild(
            this.opf.createElementNS(this.meta.namespaceURI, "meta"),
          );
        meta.setAttribute("name", "cover");
        meta.setAttribute("content", item.id);
      }
    }
    this.files[this.cover] = bytes;
  }
  add(title, content = "<p><br/></p>") {
    const file = path(this.base, crypto.randomUUID() + ".xhtml");
    const item = this.insert(file, "application/xhtml+xml");
    const ref = this.opf.createElementNS(this.spine.namespaceURI, "itemref");
    ref.setAttribute("idref", item.id);
    this.spine.append(ref);
    const doc = page(
      title,
      "<h1>" + escapeText(title) + "</h1>" + content,
      this.get("language"),
    );
    this.chapters.push({
      title,
      file,
      item,
      ref,
      doc,
      body: first(doc, "body"),
    });
    this.changed = true;
  }
  layout() {
    if (!this.style) return "";
    const { margin, line, indent } = this.style;
    const body = margin == null ? "" : `body{margin:${margin}% !important}`;
    const paragraph =
      (line == null ? "" : `line-height:${line} !important;`) +
      (indent == null ? "" : `text-indent:${indent}em !important`);
    return body + (paragraph ? `p{${paragraph}}` : "");
  }
  render(ch) {
    const tmp = document.createElement("template");
    tmp.innerHTML = clean(ch.body.innerHTML);
    const body = tmp.content;
    for (const img of body.querySelectorAll("img")) {
      const src = img.getAttribute("src") || "";
      img.setAttribute("data-original", src);
      img.setAttribute("src", this.url(path(ch.file, src)));
    }
    return tmp.innerHTML;
  }
  edit(ch, html) {
    const tmp = document.createElement("template");
    tmp.innerHTML = clean(html);
    for (const img of tmp.content.querySelectorAll("img[data-original]")) {
      img.setAttribute("src", img.dataset.original);
      img.removeAttribute("data-original");
    }
    ch.body.replaceChildren(tmp.content.cloneNode(true));
  }
  styles(ch) {
    return [
      ...all(ch.doc, "link")
        .filter((l) => l.getAttribute("rel") === "stylesheet")
        .map((l) => {
          const file = path(ch.file, l.getAttribute("href"));
          return this.files[file]
            ? strFromU8(this.files[file]).replace(
                /url\(\s*['"]?([^'")]+)['"]?\s*\)/gi,
                (_, src) => 'url("' + this.url(path(file, src)) + '")',
              )
            : "";
        }),
      ...all(ch.doc, "style")
        .filter((el) => el.id !== "epubitor-layout")
        .map((el) => el.textContent),
    ].join("\n");
  }
  save() {
    const write = (file, doc) => (this.files[file] = strToU8(serialize(doc)));
    const modified = all(this.meta, "meta").find(
      (el) => el.getAttribute("property") === "dcterms:modified",
    );
    if (modified)
      modified.textContent = new Date().toISOString().split(".")[0] + "Z";
    if (this.changed) {
      for (const { root, file, ncx } of this.tocs) {
        const list = ncx ? root : first(root, "ol");
        const entries = this.chapters
          .filter((c) => c.file !== file)
          .map((c, i) => {
            const href = escapeText(relative(file, c.file)),
              title = escapeText(c.title);
            return ncx
              ? `<navPoint id="pt${i}" playOrder="${i + 1}"><navLabel><text>${title}</text></navLabel><content src="${href}"/></navPoint>`
              : `<li><a href="${href}">${title}</a></li>`;
          });
        list.innerHTML = entries.join("");
      }
    }
    for (const ch of this.chapters) {
      if (this.style) {
        let node = ch.doc.getElementById("epubitor-layout");
        if (!node) {
          node = ch.doc.createElementNS(htmlNS, "style");
          node.id = "epubitor-layout";
          node.setAttribute("type", "text/css");
          first(ch.doc, "head").append(node);
        }
        node.textContent = this.layout();
      }
      write(ch.file, ch.doc);
    }
    for (const t of this.tocs) write(t.file, t.doc);
    write(this.base, this.opf);
    const files = { mimetype: [strToU8("application/epub+zip"), { level: 0 }] };
    for (const [key, value] of Object.entries(this.files))
      if (key !== "mimetype")
        files[key] = /\.(?:jpe?g|png|gif|woff2?|mp[34])$/i.test(key)
          ? [value, { level: 0 }]
          : value;
    return zipSync(files, { level: 1 });
  }
}
