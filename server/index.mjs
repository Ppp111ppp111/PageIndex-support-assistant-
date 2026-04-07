import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildGroundingContext,
  createPageIndex,
  estimateConfidence,
  searchIndex
} from "./page-index.mjs";
import { generateGroundedAnswer, hasNimCredentials } from "./nim-client.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const indexedPages = createPageIndex();
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || "127.0.0.1";

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
  });
  response.end(JSON.stringify(payload));
}

function parseJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
    });

    request.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });

    request.on("error", reject);
  });
}

function sendFile(response, filePath, contentType) {
  if (!fs.existsSync(filePath)) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  response.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(filePath).pipe(response);
}

function createFallbackAnswer(searchResults) {
  const top = searchResults[0];

  if (!top) {
    return "I do not have enough verified information in the indexed support pages to answer that yet.";
  }

  const passageText = top.passages
    .map((passage) => `${passage.heading}: ${passage.text}`)
    .join(" ");

  return `${passageText} [${top.id}]`;
}

async function handleChat(request, response) {
  try {
    const body = await parseJsonBody(request);
    const message = String(body.message || "").trim();
    const conversation = Array.isArray(body.conversation) ? body.conversation : [];

    if (!message) {
      sendJson(response, 400, { error: "Message is required." });
      return;
    }

    const matches = searchIndex(message, indexedPages, { limit: 3 });
    const confidence = estimateConfidence(matches);

    if (matches.length === 0 || confidence < 0.18) {
      sendJson(response, 200, {
        answer:
          "I do not have enough verified information in the indexed support pages to answer that. Please ask about shipping, returns, subscriptions, account access, or damaged orders.",
        confidence,
        citations: [],
        matches: []
      });
      return;
    }

    const citations = matches.map((match) => match.id);
    const groundingContext = buildGroundingContext(matches);
    const answer = hasNimCredentials()
      ? await generateGroundedAnswer({
          question: message,
          groundingContext,
          citations,
          conversation
        })
      : createFallbackAnswer(matches);

    sendJson(response, 200, {
      answer,
      confidence,
      citations,
      matches
    });
  } catch (error) {
    sendJson(response, 500, {
      error: error.message || "Unexpected server error."
    });
  }
}

const server = http.createServer(async (request, response) => {
  if (!request.url) {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }

  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  if (request.method === "GET" && request.url === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      provider: "nvidia-nim",
      model: process.env.NVIDIA_NIM_MODEL || "meta/llama-3.3-70b-instruct",
      indexedPages: indexedPages.length
    });
    return;
  }

  if (request.method === "POST" && request.url === "/api/chat") {
    await handleChat(request, response);
    return;
  }

  if (process.env.NODE_ENV === "production") {
    if (request.url.startsWith("/assets/")) {
      const assetPath = path.join(distDir, request.url);
      const extension = path.extname(assetPath);
      const contentType =
        extension === ".js"
          ? "application/javascript"
          : extension === ".css"
            ? "text/css"
            : "application/octet-stream";
      sendFile(response, assetPath, contentType);
      return;
    }

    sendFile(response, path.join(distDir, "index.html"), "text/html");
    return;
  }

  response.writeHead(404, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, host, () => {
  console.log(`Support chatbot server running on http://${host}:${port}`);
});
