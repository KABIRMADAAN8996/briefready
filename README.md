# BriefReady

BriefReady turns a pasted client chat or email into an editable project brief without inventing missing details. It shows the original message alongside **Confirmed**, **Unclear**, and **Missing** items, verifies every cited phrase verbatim on the backend, flags vague words like *"modern"* or *"ASAP"*, and gives you one-click copy buttons for the draft brief and prioritised client questions.

Built by **Kabir Madaan** (**Autonomous Alpha**) for **We Code Coders — Round 2**.

## What it does
- Keeps the original pasted request visible side by side with the review
- Labels extracted points as **Confirmed**, **Unclear**, or **Missing**
- Runs a deterministic substring check (`verifier.js`) after the Gemini API responds—any quote that doesn't appear verbatim in the pasted text is downgraded to **Unclear**
- Flags vague wording (e.g., *modern*, *simple*, *ASAP*, *quickly*) and pairs each term with a clarifying question
- Pre-fills only confirmed details in the editable brief; unresolved fields stay `To be confirmed`
- Lets you edit brief fields and deliverables checklist items inline, saved in `localStorage` (nothing is stored on the server)
- One-click copy for **Client Questions** and **Brief + Checklist**

## Tech stack
- **Frontend:** HTML5, CSS3, Bootstrap 5, Vanilla JavaScript
- **Backend:** Node.js, Express
- **AI Extraction:** Gemini API (`@google/genai`) with JSON Schema structured outputs
- **Validation:** Zod + whitespace-normalised substring quote verifier

## Run locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.

## Disclosure
- Uses the Gemini API (`@google/genai`) for structured extraction and Bootstrap 5 for responsive layout.
- No database or login required; client requests are not persisted on the server.
