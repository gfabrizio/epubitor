import { t, locale, preference, remember } from "./i18n";
import { escapeText as esc } from "./book";
import {
  prompts,
  snapshot,
  validateSuggestions,
  exportChanges,
} from "./review-engine";
import "./review.css";

const defaults = {
  openai: "gpt-5-mini",
  deepseek: "deepseek-flash",
  openrouter: "openai/gpt-5-mini",
};
const errors = {
  400: "Check the model and request settings.",
  401: "The API key was rejected.",
  403: "Access denied. Check the key and local server.",
  402: "Insufficient provider credit.",
  404: "Model or review endpoint not found.",
  422: "Invalid review response. Try a different model.",
  429: "Provider limit reached. Try again later.",
  504: "The review timed out.",
};

function demo(batch) {
  const first = batch.segments.find(
    (s) => s.tag === "p" && s.text.trim().length > 4,
  );
  const before = first?.text.trim();
  return {
    edits: first
      ? [
          {
            id: first.id,
            before,
            after: before.replace(/[.!?…]+$/, "") + "…",
            reason: t(
              "Example only. A softer pause at the end of the paragraph.",
            ),
          },
        ]
      : [],
    layout: batch.allowLayout
      ? [
          {
            field: "margin",
            value: batch.layout?.margin === 5 ? 6 : 5,
            reason: t("Example only. Compare the available reading width."),
          },
        ]
      : [],
    notes: [
      t("Local demo. No AI was contacted and no real assessment was made."),
    ],
  };
}

export function openReview(book, index, download) {
  const dialog = document.getElementById("reviewDialog");
  const $ = (selector) => dialog.querySelector(selector);
  const drafts = Object.fromEntries(
    Object.keys(prompts).map((lang) => [
      lang,
      preference("review-" + lang, prompts[lang]),
    ]),
  );
  let language = preference("review-language", locale);
  if (!Object.hasOwn(prompts, language)) language = locale;
  let controller;
  dialog.innerHTML = `
 <div class="reviewHead"><h2 id="reviewTitle">${t("AI review")}</h2><button type="button" id="dismiss" aria-label="${t("Close")}">×</button></div>
 <form id="reviewSettings" autocomplete="off">
 <div class="pair">
 <label>${t("Provider")}<select id="provider"><option value="openai">OpenAI / Codex</option><option value="deepseek">DeepSeek</option><option value="openrouter">OpenRouter</option></select></label>
 <label>${t("Model")}<input id="model" required maxlength="120" spellcheck="false"></label>
 </div>
 <label>${t("API key")}<input type="password" id="apiKey" required autocomplete="off" spellcheck="false" placeholder="${t("Cleared when you close this window")}"></label>
 <p id="keyHint"></p>
 <div class="pair">
 <label>${t("Review scope")}<select id="scope"><option value="chapter">${t("Current chapter")} · ${esc(book.chapters[index].title)}</option><option value="book">${t("Entire book")} (${book.chapters.length})</option></select></label>
 <label>${t("Prompt and report language")}<select id="promptLanguage"><option value="en">English</option><option value="pt-BR">Português (Brasil)</option></select></label>
 </div>
 <div><div class="promptHead"><label for="prompt">${t("Editorial prompt")}</label><button type="button" id="resetPrompt">${t("Restore default")}</button></div>
 <textarea id="prompt" rows="7" required maxlength="8000"></textarea></div>
 <p class="disclosure">${t("Starting a review sends the selected text, book metadata, layout and prompt to your provider. Longer books use multiple requests. API charges may apply. Only prompts and language preferences are saved locally.")}</p>
 <div class="reviewActions"><button type="button" class="outline" id="demo">${t("Try local demo")}</button><button class="primary">${t("Start review")}</button></div>
 </form>
 <div id="reviewProgress" hidden><progress></progress><p role="status"></p><button class="outline" id="cancel">${t("Cancel")}</button></div>
 <div id="reviewReport" hidden></div>
 <p role="alert" id="reviewError"></p>`;
  const form = $("#reviewSettings"),
    progress = $("#reviewProgress"),
    report = $("#reviewReport");
  const key = $("#apiKey"),
    prompt = $("#prompt"),
    provider = $("#provider");
  const changeProvider = () => {
    key.value = "";
    $("#model").value = defaults[provider.value];
    $("#keyHint").textContent =
      provider.value === "openai"
        ? t(
            "Use an OpenAI Platform API key, not a ChatGPT session token. Choose a model available to your account.",
          )
        : "";
  };
  provider.onchange = changeProvider;
  changeProvider();
  $("#promptLanguage").value = language;
  function loadPrompt() {
    prompt.lang = language;
    prompt.value = drafts[language];
  }
  loadPrompt();
  $("#promptLanguage").onchange = (e) => {
    language = e.target.value;
    remember("review-language", language);
    loadPrompt();
  };
  prompt.oninput = () => {
    drafts[language] = prompt.value;
    remember("review-" + language, prompt.value);
  };
  $("#resetPrompt").onclick = () => {
    prompt.value = prompts[language];
    prompt.oninput();
  };
  $("#dismiss").onclick = () => dialog.close();
  dialog.onclose = () => {
    controller?.abort();
    key.value = "";
    form.oninput = null;
    dialog.replaceChildren();
    dialog.onclose = null;
  };
  $("#cancel").onclick = () => controller?.abort();
  function back() {
    progress.hidden = report.hidden = true;
    form.hidden = false;
    report.replaceChildren();
  }
  function results(review, changes, notes, skipped, isDemo) {
    progress.hidden = true;
    report.hidden = false;
    const unique = [...new Set(notes)];
    report.innerHTML = `<h3>${isDemo ? t("Demo report") : t("Review report")} · ${changes.length} ${t("suggestions")}</h3>
 <p>${t("Select corrections for a separate EPUB. Layout changes affect every chapter. The original draft stays unchanged.")}</p>
 ${skipped ? `<p>${t("Unmatched or unsafe suggestions skipped")}: ${skipped}</p>` : ""}
 ${unique.length ? `<h4>${t("Manual checks")}</h4><ul>${unique.map((n) => "<li>" + esc(n) + "</li>").join("")}</ul>` : ""}
 ${changes.length ? `<label class="pick"><input id="allChanges" type="checkbox" checked> ${t("Select all")}</label>` : `<p>${t("No applicable changes found.")}</p>`}
 <div class="changeList">${changes.map((c) => `<label class="pick"><input type="checkbox" checked><span><b>${esc(c.chapter)}</b><del>${esc(c.before)}</del><ins>${esc(c.after)}</ins><small>${esc(c.reason)}</small></span></label>`).join("")}</div>
 <div class="reviewActions"><button class="outline" id="back">${t("Back")}</button><button class="primary" id="revised"></button></div>`;
    $("#back").onclick = back;
    const boxes = [...dialog.querySelectorAll(".changeList input")];
    const selected = () => changes.filter((_, i) => boxes[i].checked);
    const all = $("#allChanges");
    function update() {
      const count = selected().length;
      $("#revised").disabled = !count;
      $("#revised").textContent = t("Export revised EPUB") + " (" + count + ")";
      if (all) {
        all.checked = count === changes.length;
        all.indeterminate = count > 0 && !all.checked;
      }
    }
    if (all)
      all.onchange = () => {
        boxes.forEach((c) => (c.checked = all.checked));
        update();
      };
    boxes.forEach((c) => (c.onchange = update));
    update();
    $("#revised").onclick = () => {
      download(
        exportChanges(review.copy, selected()),
        book.get("title") + (isDemo ? "-demo" : "-revised") + ".epub",
      );
      dialog.close();
    };
    dialog.scrollTop = 0;
  }
  async function run(isDemo) {
    if (!isDemo && (!prompt.value.trim() || !key.value.trim())) {
      $("#reviewError").textContent = t("Enter a key and a prompt.");
      return;
    }
    form.hidden = true;
    progress.hidden = false;
    $("#reviewError").textContent = "";
    controller = new AbortController();
    const { signal } = controller;
    const changes = [],
      notes = [];
    let skipped = 0;
    try {
      const review = snapshot(
        book.save(),
        $("#scope").value === "book" ? null : index,
      );
      if (!review.batches.length)
        throw Error("No readable text in this selection.");
      for (const [i, batch] of review.batches.entries()) {
        $("progress").max = review.batches.length;
        $("progress").value = i;
        $("#reviewProgress p").textContent =
          t("Reviewing section") +
          " " +
          (i + 1) +
          " " +
          t("of") +
          " " +
          review.batches.length;
        let result;
        if (isDemo) result = demo(batch);
        else {
          const response = await fetch("/api/review", {
            method: "POST",
            signal,
            redirect: "error",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + key.value.trim(),
            },
            body: JSON.stringify({
              provider: provider.value,
              model: $("#model").value.trim(),
              language,
              prompt: prompt.value,
              batch,
            }),
          });
          if (!response.ok)
            throw Error(
              errors[response.status] ||
                "Provider unavailable. Check your connection and local server.",
            );
          result = await response.json();
        }
        signal.throwIfAborted();
        const checked = validateSuggestions(review, batch, result);
        changes.push(...checked.changes);
        notes.push(...checked.notes);
        skipped += checked.skipped;
      }
      results(review, changes, notes, skipped, isDemo);
    } catch (error) {
      if (!dialog.open || !form.isConnected) return;
      back();
      const known = [
        ...Object.values(errors),
        "No readable text in this selection.",
      ];
      $("#reviewError").textContent = signal.aborted
        ? t("Review cancelled.")
        : t(
            known.includes(error.message)
              ? error.message
              : "Provider unavailable. Check your connection and local server.",
          );
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    run(false);
  };
  $("#demo").onclick = () => run(true);
  dialog.showModal();
}
