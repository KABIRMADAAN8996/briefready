const normalize = (str = "") =>
  String(str).toLowerCase().replace(/\s+/g, " ").trim();

const BRIEF_KEYS = [
  "project_summary",
  "pages_or_screens",
  "core_features",
  "content_owner",
  "deadline",
  "definition_of_done"
];

export function verifyReview(originalText, rawReview = {}) {
  const normSource = normalize(originalText);
  const confirmed = [];
  const downgraded = [];

  for (const item of rawReview.confirmed || []) {
    const point = String(item?.point || "").trim();
    const quote = String(item?.exact_quote || "").trim();
    if (!point) continue;

    if (quote.length > 0 && normSource.includes(normalize(quote))) {
      confirmed.push({ point, exact_quote: quote, quote_verified: true });
    } else {
      downgraded.push({
        point,
        reason: "Cited quote was not found verbatim in the original request.",
        exact_quote: quote,
        quote_verified: false
      });
    }
  }

  const unclear = [
    ...downgraded,
    ...(rawReview.unclear || [])
      .filter((item) => item && String(item.point || "").trim())
      .map((item) => {
        const quote = String(item.exact_quote || "").trim();
        return {
          point: String(item.point).trim(),
          reason: String(item.reason || "Needs clarification.").trim(),
          exact_quote: quote,
          quote_verified: quote.length > 0 && normSource.includes(normalize(quote))
        };
      })
  ];

  const missing = (rawReview.missing || [])
    .map((m) => String(m || "").trim())
    .filter(Boolean);

  const vague_terms = (rawReview.vague_terms || [])
    .filter((v) => v && String(v.term || "").trim())
    .map((v) => ({
      term: String(v.term).trim(),
      why_vague: String(v.why_vague || "Subjective or unmeasured term.").trim()
    }));

  const checklist = (rawReview.checklist || [])
    .map((c) => String(c || "").trim())
    .filter(Boolean);

  const priorityRank = { critical: 0, high: 0, scope: 1, medium: 1, low: 2 };
  const questions = (rawReview.questions || [])
    .filter((q) => q && String(q.question || "").trim())
    .map((q) => ({
      priority: String(q.priority || "Medium").trim(),
      question: String(q.question).trim()
    }))
    .sort((a, b) => {
      const ra = priorityRank[a.priority.toLowerCase()] ?? 1;
      const rb = priorityRank[b.priority.toLowerCase()] ?? 1;
      return ra - rb;
    });

  const brief = {};
  for (const key of BRIEF_KEYS) {
    const val = String(rawReview.brief?.[key] || "").trim();
    brief[key] = val.length > 0 ? val : "To be confirmed";
  }

  return {
    confirmed,
    unclear,
    missing,
    vague_terms,
    checklist,
    questions,
    brief,
    stats: {
      confirmed_count: confirmed.length,
      unclear_count: unclear.length,
      missing_count: missing.length,
      downgraded_count: downgraded.length
    }
  };
}
