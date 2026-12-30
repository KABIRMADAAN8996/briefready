import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { verifyReview } from "./verifier.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "public")));

const buckets = new Map();
const WINDOW_MS = 60_000;
const MAX_REQ = 15;

function rateLimit(req, res, next) {
  const key = req.ip || "local";
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_REQ) {
    return res.status(429).json({ error: "Too many requests. Please wait a minute." });
  }
  hits.push(now);
  buckets.set(key, hits);
  next();
}

const RequestSchema = z.object({
  requestText: z.string().trim().min(5, "Paste at least 5 characters.").max(8000, "Keep the request under 8000 characters.")
});

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    confirmed: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          point: { type: Type.STRING },
          exact_quote: { type: Type.STRING }
        },
        required: ["point", "exact_quote"]
      }
    },
    unclear: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          point: { type: Type.STRING },
          reason: { type: Type.STRING },
          exact_quote: { type: Type.STRING }
        },
        required: ["point", "reason", "exact_quote"]
      }
    },
    missing: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    vague_terms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          why_vague: { type: Type.STRING }
        },
        required: ["term", "why_vague"]
      }
    },
    checklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          priority: { type: Type.STRING },
          question: { type: Type.STRING }
        },
        required: ["priority", "question"]
      }
    },
    brief: {
      type: Type.OBJECT,
      properties: {
        project_summary: { type: Type.STRING },
        pages_or_screens: { type: Type.STRING },
        core_features: { type: Type.STRING },
        content_owner: { type: Type.STRING },
        deadline: { type: Type.STRING },
        definition_of_done: { type: Type.STRING }
      },
      required: [
        "project_summary",
        "pages_or_screens",
        "core_features",
        "content_owner",
        "deadline",
        "definition_of_done"
      ]
    }
  },
  required: [
    "confirmed",
    "unclear",
    "missing",
    "vague_terms",
    "checklist",
    "questions",
    "brief"
  ]
};

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, geminiConfigured: Boolean(ai) });
});

app.post("/api/review", rateLimit, async (req, res) => {
  const parsed = RequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input." });
  }

  if (!ai) {
    return res.status(503).json({
      error: "GEMINI_API_KEY is not set on the server. Add it in your .env file and restart."
    });
  }

  try {
    const MODELS = [
      "gemini-flash-lite-latest",
      "gemini-2.5-flash-lite",
      "gemini-flash-latest"
    ];

    const payload = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                "You review client project requests strictly without inventing facts. " +
                "Every confirmed and unclear item MUST include an exact_quote copied verbatim from the pasted request. " +
                "Flag subjective/vague words like modern, simple, clean, quickly, ASAP, user-friendly. " +
                "For any brief field not explicitly settled in the text, output exactly 'To be confirmed'. " +
                "Use priority values: Critical, Scope, or Nice-to-Have for client questions.\n\n" +
                "CLIENT REQUEST:\n" +
                parsed.data.requestText
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema
      }
    });

    let data = null;
    let lastError = "All models unavailable.";

    for (const model of MODELS) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`; const apiRes = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload }); const json = await apiRes.json(); if (apiRes.ok) { data = json; break; } lastError = json?.error?.message || `HTTP ${apiRes.status}`;
    }

    if (!data) {
      throw new Error(lastError);
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const rawReview = JSON.parse(rawText);
    const verified = verifyReview(parsed.data.requestText, rawReview);
    return res.json(verified);
    }catch (err) {
    console.error("Review failed:", err?.message, err?.cause || err);
    return res.status(502).json({
      error: "Could not complete brief review right now. Please retry."
    });
  }
});

app.listen(PORT, () => {
  console.log(`BriefReady running on http://localhost:${PORT}`);
});




