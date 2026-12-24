import { test, expect } from "@playwright/test";
import { requestReview } from "../server/review.js";
import { unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";

test("provider adapters use fixed destinations and do not echo keys or upstream errors", async () => {
  for (const provider of ["openai", "deepseek", "openrouter"]) {
    const input = {
      provider,
      model: "sample",
      language: "en",
      prompt: "check",
      batch: { segments: [] },
    };
    const result = { edits: [], layout: [], notes: ["ok"] };
    const content = JSON.stringify(result);
    const response = await requestReview(
      input,
      "test-key",
      undefined,
      async (url, options) => {
        expect(new URL(url).hostname).toBe(
          {
            openai: "api.openai.com",
            deepseek: "api.deepseek.com",
            openrouter: "openrouter.ai",
          }[provider],
        );
        expect(options.headers.Authorization).toBe("Bearer test-key");
        expect(options.body).not.toContain("test-key");
        const body = JSON.parse(options.body);
        if (provider === "openai") expect(body.store).toBe(false);
        else expect(body.messages[1].content).toContain("segments");
        return Response.json(
          provider === "openai"
            ? {
                output: [
                  {
                    type: "message",
                    content: [{ type: "output_text", text: content }],
                  },
                ],
              }
            : { choices: [{ message: { content } }] },
        );
      },
    );
    expect(response).toEqual({ status: 200, result });
    expect(
      await requestReview(
        input,
        "fake",
        undefined,
        async () => new Response("fake", { status: 401 }),
      ),
    ).toEqual({ status: 401 });
  }
});

test("review route rejects unexpected origins and providers", async ({
  request,
  baseURL,
}) => {
  for (const origin of ["https://example.com", baseURL]) {
    const r = await request.post("/api/review", {
      headers: { origin, authorization: "Bearer fake" },
      data: { provider: "other" },
    });
    expect(r.status()).toEqual(origin === baseURL ? 400 : 403);
  }
});

test("local demo, prompt persistence, language independence and narrow screens", async ({
  page,
}) => {
  let sent = 0;
  await page.route("**/api/review", (route) => {
    sent++;
    return route.abort();
  });
  await page.goto("/");
  await page.selectOption("#locale", "pt-BR");
  await page.click("#review");
  await expect(page.locator("#prompt")).toHaveValue(/gramática/);
  await page.fill("#prompt", "Teste");
  await page.selectOption("#promptLanguage", "en");
  await expect(page.locator("#prompt")).toHaveValue(/grammar/);
  await page.fill("#apiKey", "fake-secret");
  await page.click("#dismiss");
  await page.click("#review");
  await expect(page.locator("#apiKey")).toHaveValue("");
  await page.selectOption("#promptLanguage", "pt-BR");
  await expect(page.locator("#prompt")).toHaveValue("Teste");
  await page.click("#resetPrompt");
  await page.setViewportSize({ width: 375, height: 800 });
  expect(
    await page
      .locator("#reviewDialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
  await page.click("#demo");
  await expect(page.locator("#reviewReport")).toContainText(
    "Relatório de demonstração",
  );
  await page.uncheck("#allChanges");
  await expect(page.locator("#revised")).toBeDisabled();
  expect(sent).toBe(0);
});
test("only selected edits are exported and the original draft is preserved", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("#review");
  await page.selectOption("#scope", "book");
  await page.fill("#apiKey", "fake-secret");
  await page.fill("#prompt", "Check my book");
  await page.route("**/api/review", (route) => {
    const req = route.request();
    const { batch, prompt } = req.postDataJSON();
    expect(req.headers().authorization).toBe("Bearer fake-secret");
    expect(prompt).toBe("Check my book");
    expect(batch.chapters.length).toBe(8);
    const id = batch.segments.find((s) => s.text.startsWith("The mist")).id;
    return route.fulfill({
      json: {
        edits: [
          { id, before: "The mist", after: "The fog", reason: "Precision" },
          { id, before: "dawn", after: "daybreak", reason: "Tone" },
          { id, before: "missing", after: "oops", reason: "Mismatch" },
          { id, before: "The mist", after: "<script>", reason: "Invalid" },
        ],
        layout: [
          { field: "margin", value: 4, reason: "Width" },
          { field: "line", value: 99, reason: "Invalid" },
        ],
        notes: ["<img src=x>"],
      },
    });
  });
  await page.click("#reviewSettings .primary");
  await expect(page.locator(".pick del")).toHaveCount(3);
  await expect(page.locator("#reviewReport img")).toHaveCount(0);
  await page.locator(".changeList input").nth(1).uncheck();
  const pending = page.waitForEvent("download");
  await page.click("#revised");
  const download = await pending;
  expect(download.suggestedFilename()).toContain("-revised.epub");
  await download.saveAs("test-results/revised.epub");
  const files = unzipSync(readFileSync(await download.path()));
  const text = Object.keys(files)
    .filter((f) => f.endsWith(".xhtml"))
    .map((f) => strFromU8(files[f]))
    .join("");
  expect(text).toContain("The fog arrived before dawn");
  expect(text).toContain("margin:4%");
  expect(text).not.toContain("fake-secret");
  await page.reload();
  await expect(page.locator("#editor")).toContainText(
    "The mist arrived before dawn",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "fake-secret",
  );
});
test("failed authentication and cancellation allow retry", async ({ page }) => {
  await page.goto("/");
  await page.click("#review");
  const audit = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes[0].html])).toEqual([]);
  await page.fill("#apiKey", "test");
  await page.selectOption("#provider", "deepseek");
  await expect(page.locator("#apiKey")).toHaveValue("");
  await page.fill("#apiKey", "fake");
  await page.route("**/api/review", (route) => route.fulfill({ status: 401 }));
  await page.click("#reviewSettings .primary");
  await expect(page.locator("#reviewError")).toContainText("rejected");
  await page.route("**/api/review", async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    await route.abort();
  });
  await page.click("#reviewSettings .primary");
  await page.click("#cancel");
  await expect(page.locator("#reviewError")).toContainText("cancelled");
});
