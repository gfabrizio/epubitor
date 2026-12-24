import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#editor")).toContainText("The lighthouse");
});
async function download(page, name) {
  const result = page.waitForEvent("download");
  await page.click("#export");
  const file = await result;
  await file.saveAs("test-results/" + name + ".epub");
  return unzipSync(readFileSync(await file.path()));
}
test("paginate, style and reopen the sample", async ({ page }) => {
  await download(page, "sample");
  await page.click("#next");
  await expect(page.locator("#page")).toContainText("Page 2");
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
  await page.keyboard.insertText(" New ending.");
  await page.click(".entry.active button:last-child");
  await page.fill("#name", "The signal");
  await page.fill("#position", "2");
  await page.click("form .primary");
  const files = await download(page, "edited");
  expect(strFromU8(files["EPUB/nav.xhtml"])).toContain("The signal");
  await page.setInputFiles("#upload", "test-results/edited.epub");
  await page.click("form .primary");
  await page.getByText("The signal", { exact: true }).first().click();
  await expect(page.locator("#editor")).toContainText("New ending.");
  await page.click("#layout");
  await expect(page.locator("#margin")).toHaveValue("11");
});
test("create a book and restore the saved draft and contents", async ({
  page,
}) => {
  await page.click("#new");
  await page.fill("#bookTitle", "Sun & Moon");
  await page.fill("#writer", "Lúcia");
  await page.click("form .primary");
  await page.click("#add");
  await page.fill("#name", "Night");
  await page.click("form .primary");
  await page.fill("#editor", "A blue sky.");
  await expect(page.locator("#saved")).toContainText("Saved");
  await page.reload();
  await page.click(".entry:nth-child(2) button");
  await expect(page.locator("#editor")).toHaveText("A blue sky.");
  await download(page, "new");
});
test("invalid uploads preserve text", async ({ page }) => {
  await page.setInputFiles("#upload", {
    name: "invalid.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.locator("#toast")).toBeVisible();
  await expect(page.locator("#editor")).toContainText("The lighthouse");
});
test("responsive layout and accessibility", async ({ page }) => {
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    if (width < 1000) await page.click("#showPreview");
    await expect(page.locator("#reader")).toBeVisible();
    const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
    expect(results.violations.map((v) => [v.id, v.nodes[0].html])).toEqual([]);
  }
});
test("cover and formatting survive import", async ({ page }) => {
  const image = await page.locator("#cover").screenshot();
  await page.click("#details");
  await page.setInputFiles("#coverFile", {
    name: "cover.png",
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
test("import EPUB 2 with NCX, images and nested stylesheets", async ({
  page,
}) => {
  const { zipSync, strToU8 } = await import("fflate");
  const image = await page.locator("#cover").screenshot();
  const buffer = zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
    "OEBPS/content.opf":
      strToU8(`<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">book</dc:identifier><dc:title>Sea</dc:title><dc:language>en</dc:language></metadata><manifest>
 <item id="a" href="text/a.xhtml" media-type="application/xhtml+xml"/><item id="pic" href="pic.png" media-type="image/png"/><item id="css" href="style.css" media-type="text/css"/><item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest><spine toc="toc"><itemref idref="a"/></spine></package>`),
    "OEBPS/text/a.xhtml": strToU8(
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Sea</title><link rel="stylesheet" type="text/css" href="../style.css"/></head><body><p>Waves <img src="../pic.png" alt="Cover"/></p></body></html>',
    ),
    "OEBPS/style.css": strToU8("p { color: #123456 }"),
    "OEBPS/pic.png": image,
    "OEBPS/toc.ncx": strToU8(
      '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="book"/></head><docTitle><text>Sea</text></docTitle><navMap><navPoint id="p1" playOrder="1"><navLabel><text>Beach</text></navLabel><content src="text/a.xhtml"/></navPoint></navMap></ncx>',
    ),
  });
  await page.setInputFiles("#upload", {
    name: "sea.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from(buffer),
  });
  await page.click("form .primary");
  await expect(page.locator("#chapters")).toContainText("Beach");
  await expect(page.locator("#editor img")).toHaveJSProperty(
    "naturalWidth",
    48,
  );
  await expect(page.frameLocator("iframe").locator("p")).toHaveCSS(
    "color",
    "rgb(18, 52, 86)",
  );
  await page.locator("#editor").press("ControlOrMeta+Home");
  await page.keyboard.insertText("Sand ");
  await page.click("#add");
  await page.click("form .primary");
  const files = await download(page, "legacy");
  expect(strFromU8(files["OEBPS/toc.ncx"])).toContain("Chapter 2");
  expect(strFromU8(files["OEBPS/text/a.xhtml"])).toContain("../pic.png");
});
test("theme and interface language persist without translating the manuscript", async ({
  page,
}) => {
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "en");
  await expect(page.locator("#locale")).toHaveCSS("font-family", /Lato/);
  await page.click("#theme");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.selectOption("#locale", "pt-BR");
  await expect(page.locator("#new")).toHaveText("Novo livro");
  await expect(page.locator("#page")).toContainText("Página");
  await expect(page.locator("#editor")).toContainText("The lighthouse");
  await expect(page.locator("#editor")).toHaveAttribute("lang", "en");
  await expect(page.locator("#saved")).toHaveText("Salvo localmente");
  const report = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(report.violations.map((v) => [v.id, v.nodes[0].html])).toEqual([]);
  await page.reload();
  await expect(root).toHaveAttribute("lang", "pt-BR");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.click("#new");
  await expect(page.locator("#modalTitle")).toHaveText("Novo livro");
  await expect(page.locator("#lang")).toHaveValue("pt-BR");
  await page.fill("#bookTitle", "Lua");
  await page.fill("#writer", "Luna");
  await page.click("form .primary");
  await page.selectOption("#locale", "en");
  await expect(page.locator("#editor")).toContainText("Capítulo 1");
  await expect(page.locator("#new")).toHaveText("New book");
  await page.click("#theme");
  await expect(root).toHaveAttribute("data-theme", "light");
});
test("switch Kindle profiles and restore the selected device", async ({
  page,
}) => {
  const models = await page.locator("#device option").allTextContents();
  const kindle = models.filter((m) => m.startsWith("Kindle"));
  expect(kindle.length).toBe(9);
  const widths = [];
  for (const name of kindle) {
    await page.selectOption("#device", name);
    await expect(page.locator("#brand")).toHaveText("kindle");
    await expect(page.frameLocator("iframe").locator("body")).toContainText(
      "The lighthouse",
    );
    widths.push(await page.locator("iframe").evaluate((el) => el.clientWidth));
  }
  expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths) * 1.5);
  await page.reload();
  await expect(page.locator("#device")).toHaveValue(kindle.at(-1));
});
