# PageIndex Customer Support Chatbot

A full-stack JavaScript customer support chatbot with:

- React frontend
- Node backend
- Page-indexed grounding instead of embedding-based RAG
- NVIDIA NIM as the answer generation provider
- Source-page citations in each response

## Why this is not vector RAG

This app does not use embeddings or a vector database. It:

1. Indexes support content at the page and section level.
2. Uses deterministic lexical scoring to find the best support pages.
3. Sends only those matched pages to NVIDIA NIM.
4. Instructs the model to answer strictly from the supplied pages and refuse unsupported claims.

That gives you a more controllable support workflow for policy-style content. It can improve precision, but no system can honestly guarantee `99% accuracy` across all user questions without evaluation on your own support dataset.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

3. Add your NVIDIA NIM API key to `.env`:

```bash
NVIDIA_NIM_API_KEY=...
```

Optional:

```bash
NVIDIA_NIM_MODEL=meta/llama-3.3-70b-instruct
NVIDIA_NIM_BASE_URL=https://integrate.api.nvidia.com
PORT=4000
HOST=127.0.0.1
```

## Run locally

```bash
npm run dev
```

Frontend:

- `http://localhost:5173`

Backend:

- `http://localhost:4000`

## Production build

```bash
npm run build
npm start
```

## GitHub-safe setup

Before pushing this repo to GitHub:

1. Keep `.env` out of version control. Only commit `.env.example`.
2. Store `NVIDIA_NIM_API_KEY` in GitHub Actions Secrets if you ever add deployment workflows.
3. Do not commit `dist/` or `node_modules/`.
4. Run the local verification step:

```bash
npm run ci
```

This repo now includes:

- CI on pushes and pull requests
- Dependabot updates for npm packages and GitHub Actions
- CodeQL analysis for JavaScript
- A `SECURITY.md` disclosure policy

## About "deploying on GitHub"

GitHub is great for source control, CI, and security scanning, but this app has a Node backend, so it cannot be fully hosted on GitHub Pages alone. The safe pattern is:

1. Push code to GitHub.
2. Let GitHub Actions run tests and builds.
3. Deploy the running app to a Node-friendly platform such as Vercel, Render, Railway, or Fly.io.

If you want, I can set up one of those next.

## API

### `POST /api/chat`

Request:

```json
{
  "message": "How do subscription downgrades work?",
  "conversation": []
}
```

Response:

```json
{
  "answer": "When a customer downgrades to a lower plan, the current plan remains active until the end of the current billing cycle. The lower price begins on the next renewal date. [PAGE-104]",
  "confidence": 0.87,
  "citations": ["PAGE-104"],
  "matches": []
}
```

## Testing

```bash
npm test
```

## Improving accuracy further

- Replace the sample `data/support-pages.json` with your real support policies.
- Add hand-authored policy pages with stable IDs.
- Add regression tests for your top 100 or top 500 customer intents.
- Add approval rules for sensitive actions like refunds, credits, and cancellations.
- Reject answers when confidence is below your threshold.

## NVIDIA NIM notes

This project calls the hosted NVIDIA NIM chat completions endpoint:

- `POST https://integrate.api.nvidia.com/v1/chat/completions`

Official references used for the integration:

- https://docs.api.nvidia.com/nim/reference/llm-apis
- https://docs.api.nvidia.com/nim/reference/meta-llama-3_3-70b-instruct
- https://docs.nvidia.com/nim/large-language-models/1.12.0/api-reference.html
