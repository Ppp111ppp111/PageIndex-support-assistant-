import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "can",
  "could",
  "by",
  "do",
  "does",
  "for",
  "from",
  "get",
  "have",
  "how",
  "i",
  "if",
  "in",
  "is",
  "it",
  "me",
  "my",
  "please",
  "of",
  "on",
  "or",
  "tell",
  "the",
  "to",
  "we",
  "what",
  "when",
  "where",
  "why",
  "will",
  "with",
  "work",
  "works",
  "would",
  "you",
  "your"
]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_PATH = path.join(__dirname, "..", "data", "support-pages.json");

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function tokenize(text) {
  return normalize(text)
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token));
}

function buildPageBody(page) {
  return page.sections
    .map((section) => `${section.heading}. ${section.body}`)
    .join(" ");
}

function buildPassages(page) {
  return page.sections.map((section, index) => ({
    id: `${page.id}-S${index + 1}`,
    heading: section.heading,
    text: section.body
  }));
}

export function loadSupportPages() {
  const raw = fs.readFileSync(DATA_PATH, "utf8");
  const pages = JSON.parse(raw);

  return pages.map((page) => ({
    ...page,
    body: buildPageBody(page),
    passages: buildPassages(page)
  }));
}

export function createPageIndex(pages = loadSupportPages()) {
  return pages.map((page) => {
    const titleTokens = tokenize(page.title);
    const keywordTokens = tokenize(page.keywords.join(" "));
    const bodyTokens = tokenize(`${page.summary} ${page.body}`);

    return {
      ...page,
      titleTokens,
      keywordTokens,
      bodyTokens,
      tokenSet: new Set([...titleTokens, ...keywordTokens, ...bodyTokens])
    };
  });
}

function scorePassage(queryTokens, passage) {
  const passageTokens = tokenize(`${passage.heading} ${passage.text}`);
  const overlap = queryTokens.filter((token) => passageTokens.includes(token)).length;
  const headingBonus = queryTokens.filter((token) =>
    tokenize(passage.heading).includes(token)
  ).length;

  return overlap * 4 + headingBonus * 2;
}

export function searchIndex(query, indexedPages, options = {}) {
  const limit = options.limit ?? 3;
  const queryTokens = tokenize(query);
  const fullQuery = normalize(query);

  if (queryTokens.length === 0) {
    return [];
  }

  const results = indexedPages
    .map((page) => {
      const titleMatches = queryTokens.filter((token) => page.titleTokens.includes(token)).length;
      const keywordMatches = queryTokens.filter((token) => page.keywordTokens.includes(token)).length;
      const bodyMatches = queryTokens.filter((token) => page.bodyTokens.includes(token)).length;
      const exactTitleBoost = normalize(page.title).includes(fullQuery) ? 12 : 0;
      const summaryBoost = normalize(page.summary).includes(fullQuery) ? 8 : 0;

      const passages = page.passages
        .map((passage) => ({
          ...passage,
          score: scorePassage(queryTokens, passage)
        }))
        .filter((passage) => passage.score > 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, 2);

      const passageBoost = passages.reduce((total, passage) => total + passage.score, 0);
      const score =
        titleMatches * 10 +
        keywordMatches * 8 +
        bodyMatches * 3 +
        exactTitleBoost +
        summaryBoost +
        passageBoost;

      return {
        id: page.id,
        title: page.title,
        category: page.category,
        summary: page.summary,
        score,
        passages
      };
    })
    .filter((page) => page.score >= 10)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);

  return results;
}

export function buildGroundingContext(searchResults) {
  return searchResults
    .map((result) => {
      const passages = result.passages
        .map((passage) => `- ${passage.heading}: ${passage.text}`)
        .join("\n");

      return `[${result.id}] ${result.title}\nSummary: ${result.summary}\n${passages}`;
    })
    .join("\n\n");
}

export function estimateConfidence(searchResults) {
  if (searchResults.length === 0) {
    return 0;
  }

  const topScore = searchResults[0].score;
  const secondScore = searchResults[1]?.score ?? 0;
  const spread = Math.max(topScore - secondScore, 0);
  const normalized = Math.min(1, topScore / 60);
  const spreadBonus = Math.min(0.18, spread / 100);

  return Number(Math.min(0.98, normalized + spreadBonus).toFixed(2));
}
