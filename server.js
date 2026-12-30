// server.ts
import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";

// src/server/searchHandlers.ts
import { GoogleGenAI } from "@google/genai";
function getGeminiApiKey() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return "";
  }
  return apiKey;
}
function getGeminiClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
function getSerperApiKey(clientKey) {
  if (typeof clientKey === "string" && clientKey.trim()) {
    return clientKey.trim();
  }
  const envKey = process.env.SERPER_API_KEY?.trim() || "";
  if (!envKey || envKey === "MY_SERPER_API_KEY") {
    return "";
  }
  return envKey;
}
function readJsonBody(body) {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof body === "object") {
    return body;
  }
  return {};
}
function handlePreflightOrMethod(req, res, allowedMethod) {
  if (req.method === "OPTIONS") {
    res.setHeader?.("Allow", `${allowedMethod}, OPTIONS`);
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return false;
  }
  if (req.method && req.method.toUpperCase() !== allowedMethod) {
    res.setHeader?.("Allow", allowedMethod);
    res.status(405).json({ error: `Method ${req.method} not allowed. Use ${allowedMethod}.` });
    return false;
  }
  return true;
}
function handleHealth(req, res) {
  if (!handlePreflightOrMethod(req, res, "GET")) return;
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiApiKey()),
    serverSerperConfigured: Boolean(getSerperApiKey())
  });
}
async function handleSerperSearch(req, res) {
  if (!handlePreflightOrMethod(req, res, "POST")) return;
  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const gl = typeof body.gl === "string" && body.gl.trim() ? body.gl.trim().toLowerCase() : void 0;
    const serperKey = getSerperApiKey(body.clientSerperKey);
    if (!query) {
      res.status(400).json({ error: "Search query cannot be empty." });
      return;
    }
    if (!serperKey) {
      res.status(400).json({
        code: "MISSING_SERPER_KEY",
        error: "Serper.dev API key is not configured. Add your key in Settings or switch to Demo Mode."
      });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12e3);
    const payload = {
      q: query,
      num: 15
    };
    if (gl) {
      payload.gl = gl;
    }
    const upstream = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": serperKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      const statusCode = upstream.status === 401 || upstream.status === 403 ? 401 : 502;
      res.status(statusCode).json({
        error: statusCode === 401 ? "Invalid Serper.dev API key. Please check your key in Settings." : `Serper.dev returned status ${upstream.status}${errText ? `: ${errText.slice(0, 180)}` : "."}`
      });
      return;
    }
    const data = await upstream.json();
    const results = Array.isArray(data.organic) ? data.organic.filter((item) => Boolean(item && item.title && item.link)).map((item, idx) => ({
      title: String(item.title ?? ""),
      link: String(item.link ?? ""),
      snippet: String(item.snippet ?? ""),
      position: typeof item.position === "number" ? item.position : idx + 1,
      date: typeof item.date === "string" ? item.date : void 0
    })) : [];
    res.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to complete Serper search.";
    res.status(502).json({ error: message });
  }
}
async function handleRewriteQuery(req, res) {
  if (!handlePreflightOrMethod(req, res, "POST")) return;
  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "Global";
    const category = typeof body.category === "string" ? body.category.trim() : "all";
    if (!query) {
      res.status(400).json({ error: "Query is required." });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured in Secrets yet."
      });
      return;
    }
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      generation_config: { thinking_level: "minimal" },
      system_instruction: [
        "You optimize search queries for HostHub, a Myanmar-focused meta-search engine for the global Myanmar diaspora.",
        "Given a user query (in English, Burmese Unicode, or mixed), rewrite it into concise, high-signal Google search keywords without adding boolean operators (HostHub appends Myanmar/country clauses separately).",
        'Translate Burmese-only concepts into clean bilingual English + key Burmese terms when helpful (e.g., "\u1014\u101A\u1030\u1038\u101A\u1031\u102C\u1000\u103A \u101B\u103E\u1031\u1037\u1014\u1031" -> "immigration lawyer New York", "\u1010\u102D\u102F\u1000\u103B\u102D\u102F \u1006\u1031\u1038\u1001\u1014\u103A\u1038" -> "medical clinic doctor Tokyo").',
        "Keep proper nouns, cities, and visa types intact."
      ].join(" "),
      input: JSON.stringify({ query, country, category }),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            rewrittenQuery: { type: "string" },
            detectedLanguage: { type: "string", enum: ["en", "mm", "mixed"] },
            intentNote: { type: "string" }
          },
          required: ["rewrittenQuery", "detectedLanguage"]
        }
      }
    });
    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: "Gemini returned an empty query rewrite." });
      return;
    }
    res.json(JSON.parse(raw));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Query rewrite failed.";
    res.status(502).json({ error: message });
  }
}
async function handleSummarizeResults(req, res) {
  if (!handlePreflightOrMethod(req, res, "POST")) return;
  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "Global";
    const language = body.language === "mm" ? "mm" : "en";
    const results = Array.isArray(body.results) ? body.results.slice(0, 8) : [];
    if (!query || results.length === 0) {
      res.status(400).json({ error: "Query and at least one filtered result are required." });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured in Settings > Secrets yet. Add a Gemini API key to enable AI Quick Summaries."
      });
      return;
    }
    const sourcesText = results.map(
      (item, i) => {
        const idx = typeof item.position === "number" ? item.position : i + 1;
        return `[${idx}] ${item.title ?? ""} (${item.domain ?? ""})
${item.snippet ?? ""}`;
      }
    ).join("\n\n");
    const systemInstruction = [
      'You write the "AI Quick Summary" card for HostHub, a Myanmar diaspora meta-search engine.',
      "Synthesize ONLY facts present in the numbered search results below.",
      "Keep it crisp, practical, and scannable (2\u20133 concise sentences or bullet points max).",
      "Always cite sources inline using exact bracket numbers like [1], [2] corresponding to the numbered results.",
      "Do NOT invent phone numbers, prices, URLs, or facts outside the snippets.",
      language === "mm" ? "OUTPUT LANGUAGE: Write clearly and concisely in Myanmar Unicode (\u1019\u103C\u1014\u103A\u1019\u102C\u1018\u102C\u101E\u102C), keeping essential English terms (e.g. TPS, HDB, NHS, S Pass) where helpful." : "OUTPUT LANGUAGE: Write clearly and concisely in English."
    ].join("\n");
    const prompt = [
      `User search: "${query}"`,
      `Selected region: ${country}`,
      "",
      "Filtered search results:",
      sourcesText
    ].join("\n");
    const withTimeout = (promise, ms, label) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      promise.then(
        (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        }
      );
    });
    let summary = "";
    let usedModel = "Gemini";
    let lastError = null;
    for (const candidate of ["gemini-helium", "gemini-3.5-flash-lite"]) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: candidate,
            store: false,
            ...candidate === "gemini-helium" ? { generation_config: { thinking_level: "minimal" } } : {},
            system_instruction: systemInstruction,
            input: prompt
          }),
          16e3,
          candidate
        );
        const text = interaction.output_text?.trim() || "";
        if (text) {
          summary = text;
          usedModel = candidate === "gemini-helium" ? "Gemini" : "Gemini Lite";
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }
    if (!summary) {
      const msg = lastError instanceof Error ? lastError.message : "Gemini returned an empty summary.";
      res.status(502).json({ error: msg });
      return;
    }
    const citedPositions = Array.from(
      new Set(
        Array.from(summary.matchAll(/\[(\d+)\]/g)).map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && n >= 1 && n <= results.length)
      )
    );
    res.json({
      summary,
      language,
      citedPositions,
      model: usedModel
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to generate summary.";
    res.status(502).json({ error: `Gemini summary failed: ${message}` });
  }
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var isProd = process.env.NODE_ENV === "production";
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.get("/api/health", (req, res) => {
    handleHealth(req, res);
  });
  app.post("/api/search", async (req, res) => {
    await handleSerperSearch(req, res);
  });
  app.post("/api/ai/rewrite-query", async (req, res) => {
    await handleRewriteQuery(req, res);
  });
  app.post("/api/ai/summarize", async (req, res) => {
    await handleSummarizeResults(req, res);
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });
  app.use(
    "/api",
    (err, _req, res, next) => {
      if (!err) {
        next();
        return;
      }
      const message = err instanceof Error ? err.message : "Invalid API request.";
      res.status(400).json({ error: message });
    }
  );
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa"
    });
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          "transport.connect(createHMRHandler(handleMessage));",
          "/* HMR WebSocket disabled */"
        ).replace(
          'else throw new SendBeforeConnectError("send was called before connect");',
          "else return;"
        );
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders(res, filePath) {
            if (filePath.endsWith("index.html")) {
              res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
            }
          }
        })
      );
      app.get("*", (req, res) => {
        if (req.path.startsWith("/api/")) {
          res.status(404).json({ error: "API route not found" });
          return;
        }
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HostHub server listening on http://localhost:${PORT}`);
  });
}
startServer();
