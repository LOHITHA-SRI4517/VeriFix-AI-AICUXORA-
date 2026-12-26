# VeriFix AI — Run Locally in VS Code

Verifiable Multi-Agent Code & Incident Resolution (AICUXORA 2027 · PS-07).

## Prerequisites

- **Node.js 22.13 or newer** (required for built-in `node:sqlite`) — check with `node -v`
- **Python 3** *(optional)* — needed only if you want Python bug snippets to execute inside the isolated subprocess sandbox
- **VS Code**

## Quick Start in VS Code

1. Open this project folder in **VS Code**.
2. Open the integrated terminal (**Ctrl + `** or **Terminal → New Terminal**).
3. Install dependencies:
   ```bash
   npm install
   ```
4. *(Optional)* Copy `.env.example` to `.env` if you want to enable live Gemini AI analysis on the server:
   - Leave `GEMINI_API_KEY` empty (or skip this step) to run immediately in **Demo Mode** with the local engine and real Node/Python sandbox execution.
5. Start the application:
   ```bash
   npm run dev
   ```
   *(Or simply press **F5** in VS Code using the included launch configuration.)*
6. Open your browser at:
   ```
   http://localhost:3000
   ```

## Useful Commands

- `npm run dev` — Starts the Express API + Vite frontend server on port `3000`
- `npm run build` — Builds the frontend production bundle into `dist/`
- `npm run lint` — Runs TypeScript checks (`tsc --noEmit`)
- `npm start` — Starts `server.ts` directly with Node.js (Node 22.18+)

## Folder Structure

- `server.ts` — Express REST API server and Vite middleware
- `server/db.ts` — SQLite database layer (`data/verifix.db` auto-created on first run)
- `server/sandbox.ts` — Isolated subprocess sandbox runner (JavaScript & Python)
- `server/gemini.ts` — Server-side Gemini AI integration (`@google/genai`)
- `server/pipeline.ts` — 5-agent orchestrator (Reproduction, Hypothesis, Testing, Verification, Recovery)
- `src/` — React + TypeScript + Tailwind CSS frontend dashboard
