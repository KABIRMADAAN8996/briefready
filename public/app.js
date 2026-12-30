const STORAGE_KEY = "briefready_draft_v1";

const SAMPLE_REQUEST =
  "Hey, can you build a modern website quickly for our bakery? " +
  "We need a home page, menu page, and a contact form so people can reach us. " +
  "Keep it simple and mobile-friendly. Let's launch ASAP.";

const els = {
  input: document.getElementById("requestInput"),
  sampleBtn: document.getElementById("sampleBtn"),
  clearBtn: document.getElementById("clearBtn"),
  analyzeBtn: document.getElementById("analyzeBtn"),
  status: document.getElementById("statusText"),
  workspace: document.getElementById("workspace"),
  original: document.getElementById("originalQuote"),
  summaryCounts: document.getElementById("summaryCounts"),
  findings: document.getElementById("findings"),
  briefFields: document.getElementById("briefFields"),
  checklist: document.getElementById("checklist"),
  addCheckBtn: document.getElementById("addCheckBtn"),
  questions: document.getElementById("questions"),
  copyBriefBtn: document.getElementById("copyBriefBtn"),
  copyQuestionsBtn: document.getElementById("copyQuestionsBtn")
};

let currentData = null;

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function saveDraft() {
  if (!currentData) return;
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ requestText: els.input.value, data: currentData })
  );
}

function highlightOriginal(text, confirmed, unclear) {
  let html = escapeHtml(text);
  const spans = [];

  for (const c of confirmed || []) {
    if (c.exact_quote) spans.push({ q: c.exact_quote, cls: "hl-confirmed" });
  }
  for (const u of unclear || []) {
    if (u.exact_quote && u.quote_verified) spans.push({ q: u.exact_quote, cls: "hl-unclear" });
  }

  spans.sort((a, b) => b.q.length - a.q.length);
  const used = new Set();

  for (const s of spans) {
    const key = s.q.toLowerCase();
    if (used.has(key)) continue;
    used.add(key);
    const safeQuote = escapeHtml(s.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safeQuote, "i");
    if (regex.test(html)) {
      html = html.replace(regex, (m) => `<mark class="${s.cls}">${m}</mark>`);
    }
  }
  return html;
}

function renderChecklist() {
  els.checklist.innerHTML = (currentData.checklist || [])
    .map(
      (item, idx) => `
      <li class="list-group-item d-flex gap-2 align-items-center">
        <input class="form-control form-control-sm checklist-input" data-idx="${idx}" value="${escapeHtml(item)}" />
        <button class="btn btn-outline-danger btn-sm remove-check-btn" data-idx="${idx}" type="button">&times;</button>
      </li>`
    )
    .join("");

  els.checklist.querySelectorAll(".checklist-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      currentData.checklist[Number(e.target.dataset.idx)] = e.target.value;
      saveDraft();
    });
  });

  els.checklist.querySelectorAll(".remove-check-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      currentData.checklist.splice(Number(e.target.dataset.idx), 1);
      saveDraft();
      renderChecklist();
    });
  });
}

function render(data, originalText) {
  currentData = data;
  els.workspace.classList.remove("d-none");
  els.original.innerHTML = highlightOriginal(originalText, data.confirmed, data.unclear);
  els.copyBriefBtn.disabled = false;
  els.copyQuestionsBtn.disabled = false;

  els.summaryCounts.textContent =
    `${data.confirmed.length} confirmed · ${data.unclear.length} unclear · ${data.missing.length} missing`;

  const row = (badgeText, badgeCls, body) =>
    `<li class="mb-2"><span class="badge ${badgeCls} me-2">${badgeText}</span>${body}</li>`;

  const confirmedHtml = data.confirmed
    .map((x) => row("Confirmed", "badge-soft-success", `${escapeHtml(x.point)} <code class="small">"${escapeHtml(x.exact_quote)}"</code>`))
    .join("");

  const unclearHtml = data.unclear
    .map((x) => row("Unclear", "badge-soft-warning", `${escapeHtml(x.point)} — ${escapeHtml(x.reason || "")}`))
    .join("");

  const missingHtml = data.missing
    .map((x) => row("Missing", "badge-soft-secondary", escapeHtml(x)))
    .join("");

  const downgradeNote = data.stats?.downgraded_count
    ? `<div class="alert alert-warning py-2 small mb-2">${data.stats.downgraded_count} unverified quote(s) auto-downgraded to Unclear.</div>`
    : "";

  const vagueHtml = data.vague_terms.length
    ? `<div class="small text-muted border-top pt-2 mt-2"><strong>Flagged wording:</strong> ${data.vague_terms
        .map((v) => `<em>${escapeHtml(v.term)}</em> (${escapeHtml(v.why_vague)})`)
        .join("; ")}</div>`
    : "";

  els.findings.innerHTML = `${downgradeNote}<ul class="list-unstyled mb-0">${confirmedHtml}${unclearHtml}${missingHtml}</ul>${vagueHtml}`;

  const fields = [
    ["project_summary", "Project Summary"],
    ["pages_or_screens", "Pages / Screens"],
    ["core_features", "Core Features"],
    ["content_owner", "Content Owner"],
    ["deadline", "Deadline"],
    ["definition_of_done", "Definition of Done"]
  ];

  els.briefFields.innerHTML = fields
    .map(
      ([key, label]) => `
      <div class="col-md-6">
        <label class="form-label small mb-1 text-muted">${label}</label>
        <input class="form-control form-control-sm brief-input" data-key="${key}" value="${escapeHtml(data.brief[key] || "To be confirmed")}" />
      </div>`
    )
    .join("");

  els.briefFields.querySelectorAll(".brief-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      currentData.brief[e.target.dataset.key] = e.target.value;
      saveDraft();
    });
  });

  renderChecklist();

  els.questions.innerHTML = data.questions
    .map(
      (q) =>
        `<li class="list-group-item"><strong>[${escapeHtml(q.priority)}]</strong> ${escapeHtml(q.question)}</li>`
    )
    .join("");

  saveDraft();
}

els.sampleBtn.addEventListener("click", () => {
  els.input.value = SAMPLE_REQUEST;
  els.input.focus();
});

els.clearBtn.addEventListener("click", () => {
  els.input.value = "";
  currentData = null;
  localStorage.removeItem(STORAGE_KEY);
  els.workspace.classList.add("d-none");
  els.copyBriefBtn.disabled = true;
  els.copyQuestionsBtn.disabled = true;
  els.status.textContent = "Cleared.";
});

els.addCheckBtn.addEventListener("click", () => {
  if (!currentData) return;
  currentData.checklist.push("");
  saveDraft();
  renderChecklist();
});

els.analyzeBtn.addEventListener("click", async () => {
  const requestText = els.input.value.trim();
  if (requestText.length < 5) {
    els.status.textContent = "Please paste a slightly longer client request.";
    return;
  }

  els.analyzeBtn.disabled = true;
  els.status.textContent = "Reviewing and checking quotes...";

  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestText })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Review failed.");
    render(data, requestText);
    els.status.textContent = "Ready. Edits auto-save in your browser.";
  } catch (err) {
    els.status.textContent = err.message;
  } finally {
    els.analyzeBtn.disabled = false;
  }
});

els.copyBriefBtn.addEventListener("click", async () => {
  if (!currentData) return;
  const b = currentData.brief;
  const text = [
    "# Draft Project Brief",
    `Summary: ${b.project_summary}`,
    `Pages/Screens: ${b.pages_or_screens}`,
    `Core Features: ${b.core_features}`,
    `Content Owner: ${b.content_owner}`,
    `Deadline: ${b.deadline}`,
    `Definition of Done: ${b.definition_of_done}`,
    "",
    "## Deliverables Checklist",
    ...currentData.checklist.filter(Boolean).map((item) => `- [ ] ${item}`)
  ].join("\n");
  await navigator.clipboard.writeText(text);
  els.status.textContent = "Copied brief and checklist.";
});

els.copyQuestionsBtn.addEventListener("click", async () => {
  if (!currentData) return;
  const text = currentData.questions
    .map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`)
    .join("\n");
  await navigator.clipboard.writeText(text);
  els.status.textContent = "Copied client questions.";
});

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  if (saved?.data && saved?.requestText) {
    els.input.value = saved.requestText;
    render(saved.data, saved.requestText);
  }
} catch {
  localStorage.removeItem(STORAGE_KEY);
}
