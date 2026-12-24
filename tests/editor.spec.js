import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#editor")).toContainText("O farol");
});
async function download(page, name) {
  const result = page.waitForEvent("download");
  await page.click("#export");
  const file = await result;
  await file.saveAs("test-results/" + name + ".epub");
  return unzipSync(readFileSync(await file.path()));
}
test("exemplo, paginação, layout e reabertura", async ({ page }) => {
  await download(page, "sample");
  await page.click("#next");
  await expect(page.locator("#page")).toContainText("Página 2");
  expect(
    await page
      .frames()[1]
      .evaluate(() => -document.body.getBoundingClientRect().left),
  ).toBeGreaterThan(0);
  await page.selectOption("#device", "Kobo Clara");
  await expect(page.locator("#brand")).toHaveText("kobo");
  await page.click("#layout");
  await page.locator("#margin").evaluate((el) => (el.value = "11"));
  await page.click("form .primary");
  await page.locator("#editor").press("ControlOrMeta+End");
  await page.keyboard.insertText(" Novo final.");
  await page.click(".entry.active button:last-child");
  await page.fill("#name", "O sinal");
  await page.fill("#position", "2");
  await page.click("form .primary");
  const files = await download(page, "edited");
  expect(strFromU8(files["EPUB/nav.xhtml"])).toContain("O sinal");
  await page.setInputFiles("#upload", "test-results/edited.epub");
  await page.click("form .primary");
  await page.getByText("O sinal", { exact: true }).first().click();
  await expect(page.locator("#editor")).toContainText("Novo final.");
  await page.click("#layout");
  await expect(page.locator("#margin")).toHaveValue("11");
});
test("novo livro, autosave e sumário", async ({ page }) => {
  await page.click("#new");
  await page.fill("#bookTitle", "Sol & Lua");
  await page.fill("#writer", "Lúcia");
  await page.click("form .primary");
  await page.click("#add");
  await page.fill("#name", "A noite");
  await page.click("form .primary");
  await page.fill("#editor", "Um céu azul.");
  await expect(page.locator("#saved")).toContainText("Salvo");
  await page.reload();
  await page.click(".entry:nth-child(2) button");
  await expect(page.locator("#editor")).toHaveText("Um céu azul.");
  await download(page, "new");
});
test("arquivo inválido mantém texto", async ({ page }) => {
  await page.setInputFiles("#upload", {
    name: "erro.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from("erro"),
  });
  await expect(page.locator("#toast")).toBeVisible();
  await expect(page.locator("#editor")).toContainText("O farol");
});
test("tamanhos de tela e acessibilidade da interface", async ({ page }) => {
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    if (width < 1000) await page.click("#showPreview");
    await expect(page.locator("#reader")).toBeVisible();
    const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
    expect(results.violations.map((v) => [v.id, v.nodes[0].html])).toEqual([]);
  }
});
test("capa e formatação permanecem depois da importação", async ({ page }) => {
  const image = await page.locator("#cover").screenshot();
  await page.click("#details");
  await page.setInputFiles("#coverFile", {
    name: "capa.png",
    mimeType: "image/png",
    buffer: image,
  });
  await page.click("form .primary");
  await page
    .locator("#editor p")
    .first()
    .evaluate((el) => {
      el.parentElement.focus();
      window.getSelection().selectAllChildren(el);
    });
  await page.click("[data-cmd=bold]");
  await expect(page.locator("#editor b")).toHaveCount(1);
  const files = await download(page, "cover");
  expect(Object.keys(files).some((k) => k.endsWith(".png"))).toBeTruthy();
  await page.setInputFiles("#upload", "test-results/cover.epub");
  await page.click("form .primary");
  await expect(page.locator("#editor b")).toHaveCount(1);
  await expect(page.locator("#cover")).toHaveJSProperty("naturalWidth", 48);
});
test("importa EPUB 2 com NCX, imagem e CSS em subpastas", async ({ page }) => {
  const { zipSync, strToU8 } = await import("fflate");
  const image = await page.locator("#cover").screenshot();
  const buffer = zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
    "OEBPS/content.opf":
      strToU8(`<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">book</dc:identifier><dc:title>Mar</dc:title><dc:language>pt</dc:language></metadata><manifest>
 <item id="a" href="text/a.xhtml" media-type="application/xhtml+xml"/><item id="pic" href="pic.png" media-type="image/png"/><item id="css" href="style.css" media-type="text/css"/><item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest><spine toc="toc"><itemref idref="a"/></spine></package>`),
    "OEBPS/text/a.xhtml": strToU8(
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Mar</title><link rel="stylesheet" type="text/css" href="../style.css"/></head><body><p>Ondas <img src="../pic.png" alt="Capa"/></p></body></html>',
    ),
    "OEBPS/style.css": strToU8("p { color: #123456 }"),
    "OEBPS/pic.png": image,
    "OEBPS/toc.ncx": strToU8(
      '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="book"/></head><docTitle><text>Mar</text></docTitle><navMap><navPoint id="p1" playOrder="1"><navLabel><text>Praia</text></navLabel><content src="text/a.xhtml"/></navPoint></navMap></ncx>',
    ),
  });
  await page.setInputFiles("#upload", {
    name: "mar.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(buffer),
  });
  await page.click("form .primary");
  await expect(page.locator("#chapters")).toContainText("Praia");
  await expect(page.locator("#editor img")).toHaveJSProperty(
    "naturalWidth",
    48,
  );
  await expect(page.frameLocator("iframe").locator("p")).toHaveCSS(
    "color",
    "rgb(18, 52, 86)",
  );
  await page.locator("#editor").press("ControlOrMeta+Home");
  await page.keyboard.insertText("Areia ");
  await page.click("#add");
  await page.click("form .primary");
  const files = await download(page, "legacy");
  expect(strFromU8(files["OEBPS/toc.ncx"])).toContain("Capítulo 2");
  expect(strFromU8(files["OEBPS/text/a.xhtml"])).toContain("../pic.png");
});
