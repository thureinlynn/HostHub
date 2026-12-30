// server.ts
import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";

// src/server/searchHandlers.ts
import { GoogleGenAI } from "@google/genai";

// src/utils/myanmarFilter.ts
var MYANMAR_UNICODE_RE = /[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/;
function hasMyanmarUnicode(text) {
  return MYANMAR_UNICODE_RE.test(text);
}
function decodeHtmlEntities(input) {
  if (!input) return "";
  return input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  }).replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number.parseInt(dec, 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  }).replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}
function buildNaturalMyanmarQuery(rawQuery, country, includeOrMyanmar = false) {
  const trimmed = rawQuery.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  const hasMyanmarContext = hasMyanmarUnicode(trimmed) || /\b(myanmar|burmese|burma|yangon|mandalay)\b/i.test(lower);
  const parts = [trimmed];
  if (!hasMyanmarContext) {
    parts.push(includeOrMyanmar ? "(Myanmar OR Burmese)" : "Myanmar");
  }
  if (country !== "Global" && !lower.includes(country.toLowerCase())) {
    parts.push(country);
  }
  return parts.join(" ");
}
var BURMESE_TO_ENGLISH_TERMS = [
  ["\u1014\u101A\u1030\u1038\u101A\u1031\u102C\u1000\u103A", "New York"],
  ["\u101C\u1031\u102C\u1037\u1005\u103A\u1021\u102D\u1014\u103A\u1002\u103B\u101A\u103A\u101C\u102D\u1005\u103A", "Los Angeles"],
  ["\u1006\u1014\u103A\u1016\u101B\u1014\u103A\u1005\u1005\u1039\u1005\u1000\u102D\u102F", "San Francisco"],
  ["\u1018\u1014\u103A\u1000\u1031\u102C\u1000\u103A", "Bangkok"],
  ["\u1001\u103B\u1004\u103A\u1038\u1019\u102D\u102F\u1004\u103A", "Chiang Mai"],
  ["\u1019\u1032\u1006\u1031\u102C\u1000\u103A", "Mae Sot"],
  ["\u1010\u102D\u102F\u1000\u103B\u102D\u102F", "Tokyo"],
  ["\u1021\u102D\u102F\u1006\u102C\u1000\u102C", "Osaka"],
  ["\u1005\u1004\u103A\u1000\u102C\u1015\u1030", "Singapore"],
  ["\u101C\u1014\u103A\u1012\u1014\u103A", "London"],
  ["\u1006\u102D\u102F\u1038\u101C\u103A", "Seoul"],
  ["\u1019\u1032\u101C\u103A\u1018\u102F\u1014\u103A\u1038", "Melbourne"],
  ["\u1006\u1005\u103A\u1012\u1014\u102E", "Sydney"],
  ["\u1021\u1019\u1031\u101B\u102D\u1000\u1014\u103A", "United States"],
  ["\u1011\u102D\u102F\u1004\u103A\u1038", "Thailand"],
  ["\u1002\u103B\u1015\u1014\u103A", "Japan"],
  ["\u1000\u102D\u102F\u101B\u102E\u1038\u101A\u102C\u1038", "South Korea"],
  ["\u101B\u103E\u1031\u1037\u1014\u1031", "immigration lawyer legal aid"],
  ["\u1025\u1015\u1012\u1031", "legal aid law"],
  ["\u1017\u102E\u1007\u102C", "visa permit"],
  ["\u1006\u101B\u102C\u101D\u1014\u103A", "doctor clinic"],
  ["\u1006\u1031\u1038\u1001\u1014\u103A\u1038", "medical clinic doctor"],
  ["\u1006\u1031\u1038\u101B\u102F\u1036", "hospital clinic"],
  ["\u1000\u103B\u1014\u103A\u1038\u1019\u102C\u101B\u1031\u1038", "healthcare clinic"],
  ["\u1021\u102D\u1019\u103A\u1004\u103E\u102C\u1038", "apartment room rental housing"],
  ["\u1021\u1001\u1014\u103A\u1038\u1004\u103E\u102C\u1038", "room condo rental"],
  ["\u1000\u103D\u1014\u103A\u1012\u102D\u102F", "condo apartment rental"],
  ["\u1021\u101C\u102F\u1015\u103A\u1021\u1000\u102D\u102F\u1004\u103A", "jobs hiring"],
  ["\u1021\u101C\u102F\u1015\u103A", "jobs hiring"],
  ["\u1021\u1005\u102C\u1038\u1021\u101E\u1031\u102C\u1000\u103A", "Burmese restaurant food grocery"],
  ["\u1005\u102C\u1038\u101E\u1031\u102C\u1000\u103A\u1006\u102D\u102F\u1004\u103A", "Burmese restaurant"],
  ["\u1019\u102F\u1014\u1037\u103A\u101F\u1004\u103A\u1038\u1001\u102B\u1038", "mohinga Burmese food"],
  ["\u101C\u1000\u103A\u1016\u1000\u103A", "tea leaf salad grocery"],
  ["\u101E\u1010\u1004\u103A\u1038", "news updates"],
  ["\u101E\u1036\u101B\u102F\u1036\u1038", "embassy"]
];
function expandBurmeseSearchFallback(query, country) {
  const trimmed = query.trim();
  if (!trimmed) return "";
  const mapped = [];
  for (const [mm, en] of BURMESE_TO_ENGLISH_TERMS) {
    if (trimmed.includes(mm)) {
      mapped.push(en);
    }
  }
  if (mapped.length === 0) {
    return trimmed;
  }
  const tokens = Array.from(new Set(mapped.join(" ").split(/\s+/).filter(Boolean)));
  if (country !== "Global" && !tokens.join(" ").toLowerCase().includes(country.toLowerCase())) {
    tokens.push(country);
  }
  return tokens.join(" ");
}
function unwrapSearchResultUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.endsWith("bing.com") && parsed.pathname.includes("apiclick") && parsed.searchParams.get("url")) {
      const target = parsed.searchParams.get("url").trim();
      if (/^https?:\/\//i.test(target)) {
        return target;
      }
    }
  } catch {
  }
  return trimmed;
}
function deduplicateRawResults(rawResults) {
  const seenUrls = /* @__PURE__ */ new Set();
  const seenTitles = /* @__PURE__ */ new Set();
  const unique = [];
  for (const item of rawResults) {
    if (!item?.title?.trim() || !item?.link?.trim()) continue;
    let normalizedUrl = item.link.trim();
    try {
      const parsed = new URL(normalizedUrl);
      parsed.hash = "";
      normalizedUrl = parsed.toString().replace(/\/$/, "").toLowerCase();
    } catch {
      normalizedUrl = normalizedUrl.toLowerCase();
    }
    const normalizedTitle = item.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (seenUrls.has(normalizedUrl) || normalizedTitle && seenTitles.has(normalizedTitle)) {
      continue;
    }
    seenUrls.add(normalizedUrl);
    if (normalizedTitle) {
      seenTitles.add(normalizedTitle);
    }
    unique.push(item);
  }
  return unique;
}

// src/server/searchHandlers.ts
var BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var BOT_UA = "HostHubSearchBot/1.0 (https://hosthub.app; contact@hosthub.app)";
var invalidEnvSerperUntil = 0;
var heliumCooldownUntil = 0;
function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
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
}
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
async function fetchWithTimeout(url, init, timeoutMs = 7e3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
function formatRssDate(pubDate) {
  if (!pubDate) return void 0;
  const d = new Date(pubDate);
  if (Number.isNaN(d.getTime())) return void 0;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}
function getGoogleNewsEdition(country) {
  switch (country) {
    case "United States":
      return { hl: "en-US", gl: "US", ceid: "US:en", cc: "us" };
    case "Thailand":
      return { hl: "en", gl: "TH", ceid: "TH:en", cc: "th" };
    case "Singapore":
      return { hl: "en-SG", gl: "SG", ceid: "SG:en", cc: "sg" };
    case "Japan":
      return { hl: "en", gl: "JP", ceid: "JP:en", cc: "jp" };
    case "United Kingdom":
      return { hl: "en-GB", gl: "GB", ceid: "GB:en", cc: "gb" };
    case "Australia":
      return { hl: "en-AU", gl: "AU", ceid: "AU:en", cc: "au" };
    case "South Korea":
      return { hl: "en", gl: "KR", ceid: "KR:en", cc: "kr" };
    default:
      return { hl: "en-US", gl: "US", ceid: "US:en" };
  }
}
function extractTagContent(xmlBlock, tag) {
  const match = xmlBlock.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeHtmlEntities(match[1]).trim() : "";
}
function extractSearchTerms(query) {
  const stopWords = /* @__PURE__ */ new Set([
    "a",
    "an",
    "the",
    "and",
    "or",
    "in",
    "on",
    "for",
    "to",
    "of",
    "with",
    "near",
    "me",
    "myanmar",
    "burmese",
    "burma",
    "\u1019\u103C\u1014\u103A\u1019\u102C"
  ]);
  return query.split(/[\s,/"'()]+/).map((t) => t.trim()).filter((t) => t.length >= 2 && !stopWords.has(t.toLowerCase()));
}
async function querySerperEngine(enhancedQuery, serperKey, gl) {
  try {
    const payload = { q: enhancedQuery, num: 15 };
    if (gl) payload.gl = gl;
    const upstream = await fetchWithTimeout(
      "https://google.serper.dev/search",
      {
        method: "POST",
        headers: {
          "X-API-KEY": serperKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      },
      9e3
    );
    if (upstream.status === 401 || upstream.status === 403) {
      return { results: [], status: "invalid_key" };
    }
    if (!upstream.ok) {
      return { results: [], status: "error" };
    }
    const data = await upstream.json();
    const results = Array.isArray(data.organic) ? data.organic.filter((item) => Boolean(item && item.title && item.link)).map((item, idx) => ({
      title: String(item.title ?? ""),
      link: String(item.link ?? ""),
      snippet: String(item.snippet ?? ""),
      position: typeof item.position === "number" ? item.position : idx + 1,
      date: typeof item.date === "string" ? item.date : void 0,
      sourceEngine: "Google"
    })) : [];
    return { results, status: "active" };
  } catch {
    return { results: [], status: "error" };
  }
}
async function fetchBingRssFeed(url, sourceEngine, limit = 10) {
  try {
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          "User-Agent": BROWSER_UA,
          "Accept-Language": "en-US,en;q=0.9"
        }
      },
      5500
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, limit);
    const out = [];
    for (const m of items) {
      const block = m[1];
      const title = stripTags(extractTagContent(block, "title"));
      const rawLink = extractTagContent(block, "link");
      const link = unwrapSearchResultUrl(rawLink);
      const desc = stripTags(extractTagContent(block, "description"));
      const pubDate = extractTagContent(block, "pubDate");
      if (!title || !link || !/^https?:\/\//i.test(link)) continue;
      out.push({
        title,
        link,
        snippet: desc.slice(0, 260) || title,
        date: formatRssDate(pubDate),
        sourceEngine
      });
    }
    return out;
  } catch {
    return [];
  }
}
async function queryBingEngine(baseQuery, country) {
  const focused = extractSearchTerms(baseQuery).slice(0, 5).join(" ") || baseQuery;
  const searchQuery = buildNaturalMyanmarQuery(focused, country, false);
  const webUrl = `https://www.bing.com/search?q=${encodeURIComponent(searchQuery)}&format=rss`;
  const newsUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(searchQuery)}&format=rss`;
  const [webRes, newsRes] = await Promise.allSettled([
    fetchBingRssFeed(webUrl, "Bing", 10),
    fetchBingRssFeed(newsUrl, "Bing News", 8)
  ]);
  return [
    ...webRes.status === "fulfilled" ? webRes.value : [],
    ...newsRes.status === "fulfilled" ? newsRes.value : []
  ];
}
async function fetchGoogleNewsFeed(q, edition, sourceEngine, limit = 12) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${edition.hl}&gl=${edition.gl}&ceid=${edition.ceid}`;
  const res = await fetchWithTimeout(url, { headers: { "User-Agent": BROWSER_UA } }, 6500);
  if (!res.ok) return [];
  const xml = await res.text();
  const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, limit);
  const results = [];
  for (const m of items) {
    const block = m[1];
    let title = extractTagContent(block, "title");
    const link = extractTagContent(block, "link");
    const pubDate = extractTagContent(block, "pubDate");
    const descHtml = extractTagContent(block, "description");
    const sourceMatch = block.match(/<source[^>]+url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/i);
    const publisherUrl = sourceMatch?.[1]?.trim();
    const publisherName = sourceMatch ? decodeHtmlEntities(sourceMatch[2]).trim() : "";
    if (publisherName && title.endsWith(` - ${publisherName}`)) {
      title = title.slice(0, -` - ${publisherName}`.length).trim();
    }
    let sourceDomain;
    if (publisherUrl) {
      try {
        sourceDomain = new URL(publisherUrl).hostname.replace(/^www\./i, "");
      } catch {
      }
    }
    const cleanDesc = stripTags(descHtml);
    const snippet = cleanDesc && cleanDesc !== title ? cleanDesc.slice(0, 260) : `${publisherName ? `${publisherName} \u2014 ` : ""}${title}`;
    if (title && link) {
      results.push({
        title,
        link,
        snippet,
        date: formatRssDate(pubDate),
        sourceEngine,
        sourceDomain
      });
    }
  }
  return results;
}
async function queryGoogleNewsEngine(baseQuery, rawQuery, country) {
  const edition = getGoogleNewsEdition(country);
  const focused = extractSearchTerms(baseQuery).slice(0, 4).join(" ");
  const myanmarQuery = focused ? `(Myanmar OR Burmese) ${focused}${country !== "Global" && !focused.toLowerCase().includes(country.toLowerCase()) ? ` ${country}` : ""}` : buildNaturalMyanmarQuery(baseQuery, country, true);
  const tasks = [
    fetchGoogleNewsFeed(myanmarQuery, edition, "Google News", 12)
  ];
  const coreTerms = extractSearchTerms(baseQuery).slice(0, 2).join(" ");
  if (coreTerms && coreTerms !== focused) {
    const broadQuery = `(Myanmar OR Burmese) ${coreTerms}${country !== "Global" ? ` ${country}` : ""}`;
    tasks.push(fetchGoogleNewsFeed(broadQuery, edition, "Google News", 8));
  }
  if (hasMyanmarUnicode(rawQuery) || hasMyanmarUnicode(baseQuery) || country === "Global") {
    const mmTerm = hasMyanmarUnicode(rawQuery) ? rawQuery : `\u1019\u103C\u1014\u103A\u1019\u102C ${coreTerms || baseQuery}`.trim();
    tasks.push(
      fetchGoogleNewsFeed(mmTerm, { hl: "my", gl: "MM", ceid: "MM:my" }, "Google News MM", 8)
    );
  }
  const settled = await Promise.allSettled(tasks);
  const merged = [];
  for (const s of settled) {
    if (s.status === "fulfilled") {
      merged.push(...s.value);
    }
  }
  return merged;
}
async function queryWikipediaEngine(baseQuery, rawQuery, country) {
  const tasks = [];
  const mySearchText = hasMyanmarUnicode(rawQuery) ? rawQuery.trim() : `\u1019\u103C\u1014\u103A\u1019\u102C ${extractSearchTerms(baseQuery).slice(0, 3).join(" ")}`.trim();
  tasks.push(
    (async () => {
      const url = `https://my.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(mySearchText)}&format=json&srlimit=5`;
      const res = await fetchWithTimeout(url, { headers: { "User-Agent": BOT_UA } }, 5e3);
      if (!res.ok) return [];
      const data = await res.json();
      if (data.error || !Array.isArray(data.query?.search)) return [];
      return data.query.search.filter((item) => item.title).map((item) => {
        const title = String(item.title);
        const snippet = stripTags(String(item.snippet ?? "")) || `${title} \u2014 Myanmar Wikipedia`;
        return {
          title,
          link: `https://my.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`,
          snippet,
          date: formatRssDate(item.timestamp),
          sourceEngine: "Wikipedia MY"
        };
      });
    })()
  );
  const enSearchText = buildNaturalMyanmarQuery(
    extractSearchTerms(baseQuery).slice(0, 3).join(" ") || baseQuery,
    country,
    false
  );
  tasks.push(
    (async () => {
      const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(enSearchText)}&limit=5&format=json`;
      const res = await fetchWithTimeout(url, { headers: { "User-Agent": BOT_UA } }, 5e3);
      if (!res.ok) return [];
      const data = await res.json();
      if (!Array.isArray(data) || !Array.isArray(data[1])) return [];
      const titles = data[1];
      const descs = data[2] ?? [];
      const links = data[3] ?? [];
      return titles.map((title, idx) => ({
        title,
        link: links[idx] || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`,
        snippet: descs[idx] || `${title} \u2014 Wikipedia guide & reference covering Myanmar context.`,
        sourceEngine: "Wikipedia"
      }));
    })()
  );
  const settled = await Promise.allSettled(tasks);
  return settled.flatMap((s) => s.status === "fulfilled" ? s.value : []);
}
async function queryDuckDuckGoEngine(baseQuery, country) {
  try {
    const clean = buildNaturalMyanmarQuery(
      extractSearchTerms(baseQuery).slice(0, 3).join(" ") || baseQuery,
      country,
      false
    );
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": BOT_UA } }, 5e3);
    if (!res.ok && res.status !== 202) return [];
    const data = await res.json();
    const results = [];
    if (data.AbstractURL && (data.Heading || data.AbstractText)) {
      results.push({
        title: data.Heading || clean,
        link: data.AbstractURL,
        snippet: data.AbstractText || data.Heading || "",
        sourceEngine: "DuckDuckGo"
      });
    }
    const topics = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    for (const topic of topics) {
      if (topic.FirstURL && topic.Text) {
        results.push({
          title: topic.Text.split(" - ")[0].slice(0, 110),
          link: topic.FirstURL,
          snippet: topic.Text,
          sourceEngine: "DuckDuckGo"
        });
      }
      if (Array.isArray(topic.Topics)) {
        for (const sub of topic.Topics.slice(0, 3)) {
          if (sub.FirstURL && sub.Text) {
            results.push({
              title: sub.Text.split(" - ")[0].slice(0, 110),
              link: sub.FirstURL,
              snippet: sub.Text,
              sourceEngine: "DuckDuckGo"
            });
          }
        }
      }
      if (results.length >= 6) break;
    }
    return results;
  } catch {
    return [];
  }
}
async function queryOpenStreetMapEngine(baseQuery, country) {
  try {
    const edition = getGoogleNewsEdition(country);
    const lower = baseQuery.toLowerCase();
    let placeTerm = "";
    if (/\b(food|restaurant|mohinga|tea|grocery|groceries|market|laphet)\b|အစားအသောက်|စားသောက်/.test(lower)) {
      placeTerm = "Burmese restaurant";
    } else if (/\b(doctor|clinic|hospital|medical|health|dentist)\b|ဆေးခန်း|ဆရာဝန်/.test(lower)) {
      placeTerm = "Myanmar clinic";
    } else if (/\b(temple|monastery|pagoda|church)\b|ဘုန်းကြီးကျောင်း/.test(lower)) {
      placeTerm = "Burmese monastery";
    } else if (/\b(lawyer|legal|attorney|embassy|consulate)\b|ရှေ့နေ/.test(lower)) {
      placeTerm = "Myanmar embassy";
    } else {
      placeTerm = `Burmese ${extractSearchTerms(baseQuery).slice(0, 2).join(" ")}`.trim();
    }
    const ccParam = edition.cc ? `&countrycodes=${edition.cc}` : "";
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(placeTerm)}&format=jsonv2&limit=5&addressdetails=1${ccParam}`;
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": BOT_UA } }, 5e3);
    if (!res.ok) return [];
    const places = await res.json();
    if (!Array.isArray(places)) return [];
    return places.filter((p) => p.display_name && p.osm_type && p.osm_id).map((p) => {
      const title = p.name?.trim() || p.display_name.split(",")[0].trim();
      return {
        title: `${title} (${p.type ?? p.category ?? "Place"})`,
        link: `https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`,
        snippet: `Myanmar / Burmese place listing on OpenStreetMap: ${p.display_name}`,
        sourceEngine: "OpenStreetMap"
      };
    });
  } catch {
    return [];
  }
}
async function queryMyanmarBurmeseFeeds(rawQuery, baseQuery) {
  const tokens = Array.from(
    /* @__PURE__ */ new Set([...extractSearchTerms(rawQuery), ...extractSearchTerms(baseQuery)])
  ).slice(0, 6);
  const tasks = [];
  const voaQuery = hasMyanmarUnicode(rawQuery) ? rawQuery.trim() : `\u1019\u103C\u1014\u103A\u1019\u102C ${tokens.slice(0, 2).join(" ")}`.trim();
  tasks.push(
    (async () => {
      const url = `https://burmese.voanews.com/s?k=${encodeURIComponent(voaQuery)}`;
      const res = await fetchWithTimeout(url, { headers: { "User-Agent": BROWSER_UA } }, 5500);
      if (!res.ok) return [];
      const html = await res.text();
      const matches = Array.from(
        html.matchAll(/<a[^>]+href="(\/a\/[^"]+)"[^>]*title="([^"]+)"/g)
      );
      const seen = /* @__PURE__ */ new Set();
      const out = [];
      for (const m of matches) {
        const path2 = m[1];
        const title = decodeHtmlEntities(m[2]).trim();
        if (!title || seen.has(path2)) continue;
        seen.add(path2);
        out.push({
          title,
          link: `https://burmese.voanews.com${path2}`,
          snippet: `VOA Burmese live coverage: ${title}`,
          sourceEngine: "VOA Burmese"
        });
        if (out.length >= 6) break;
      }
      return out;
    })()
  );
  for (const [feedName, feedUrl] of [
    ["RFA Burmese", "https://www.rfa.org/burmese/rss2.xml"],
    ["DVB Burmese", "https://burmese.dvb.no/feed"]
  ]) {
    tasks.push(
      (async () => {
        const res = await fetchWithTimeout(feedUrl, { headers: { "User-Agent": BROWSER_UA } }, 5500);
        if (!res.ok) return [];
        const xml = await res.text();
        const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, 25);
        const out = [];
        for (const item of items) {
          const title = extractTagContent(item[1], "title");
          const link = extractTagContent(item[1], "link");
          const desc = stripTags(extractTagContent(item[1], "description"));
          const pubDate = extractTagContent(item[1], "pubDate");
          if (!title || !link) continue;
          const haystack = `${title} ${desc}`.toLowerCase();
          const hasMatch = tokens.length === 0 || tokens.some((tok) => haystack.includes(tok.toLowerCase()));
          if (hasMatch) {
            out.push({
              title,
              link,
              snippet: desc.slice(0, 240) || `${feedName} report: ${title}`,
              date: formatRssDate(pubDate),
              sourceEngine: feedName
            });
          }
          if (out.length >= 4) break;
        }
        return out;
      })()
    );
  }
  const settled = await Promise.allSettled(tasks);
  return settled.flatMap((s) => s.status === "fulfilled" ? s.value : []);
}
function rankResults(items, queryTerms, country) {
  const engineWeight = {
    Google: 40,
    Bing: 32,
    "Google News": 26,
    "Bing News": 24,
    "Google News MM": 22,
    OpenStreetMap: 20,
    Wikipedia: 16,
    "Wikipedia MY": 18,
    DuckDuckGo: 14,
    "VOA Burmese": 14,
    "DVB Burmese": 12,
    "RFA Burmese": 12
  };
  const countryLower = country !== "Global" ? country.toLowerCase() : "";
  return items.map((item, idx) => {
    const hay = `${item.title} ${item.snippet} ${item.sourceDomain ?? ""}`.toLowerCase();
    let score = engineWeight[item.sourceEngine ?? ""] ?? 10;
    if (hasMyanmarUnicode(hay)) score += 12;
    if (/\b(myanmar|burmese|burma|yangon|mandalay)\b/.test(hay)) score += 10;
    for (const term of queryTerms) {
      if (hay.includes(term.toLowerCase())) {
        score += 14;
      }
    }
    if (countryLower && hay.includes(countryLower)) {
      score += 10;
    }
    return { item, score: score - idx * 0.01 };
  }).sort((a, b) => b.score - a.score).map((entry) => entry.item);
}
function handleHealth(req, res) {
  if (!handlePreflightOrMethod(req, res, "GET")) return;
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiApiKey()),
    serverSerperConfigured: Boolean(getSerperApiKey())
  });
}
async function handleLiveSearch(req, res) {
  if (!handlePreflightOrMethod(req, res, "POST")) return;
  try {
    const body = readJsonBody(req.body);
    const enhancedQuery = typeof body.query === "string" ? body.query.trim() : "";
    const rawQuery = typeof body.rawQuery === "string" && body.rawQuery.trim() ? body.rawQuery.trim() : enhancedQuery;
    const rewrittenQuery = typeof body.rewrittenQuery === "string" && body.rewrittenQuery.trim() ? body.rewrittenQuery.trim() : void 0;
    const country = typeof body.country === "string" && body.country.trim() ? body.country.trim() : "Global";
    const gl = typeof body.gl === "string" && body.gl.trim() ? body.gl.trim().toLowerCase() : void 0;
    const clientKeyProvided = typeof body.clientSerperKey === "string" && body.clientSerperKey.trim().length > 0;
    const serperKey = getSerperApiKey(body.clientSerperKey);
    if (!enhancedQuery && !rawQuery) {
      res.status(400).json({ error: "Search query cannot be empty." });
      return;
    }
    const expandedLocal = !rewrittenQuery && hasMyanmarUnicode(rawQuery) ? expandBurmeseSearchFallback(rawQuery, country) : "";
    const baseQuery = (rewrittenQuery || expandedLocal || rawQuery).trim();
    const queryTerms = Array.from(
      /* @__PURE__ */ new Set([...extractSearchTerms(rawQuery), ...extractSearchTerms(baseQuery)])
    );
    const shouldSkipEnvSerper = !clientKeyProvided && Date.now() < invalidEnvSerperUntil;
    const serperPromise = serperKey && !shouldSkipEnvSerper ? querySerperEngine(enhancedQuery || baseQuery, serperKey, gl).then((r) => {
      if (!clientKeyProvided && r.status === "invalid_key") {
        invalidEnvSerperUntil = Date.now() + 10 * 60 * 1e3;
      }
      return r;
    }) : Promise.resolve({ results: [], status: "not_configured" });
    const [
      serperRes,
      bingRes,
      googleNewsRes,
      wikiRes,
      ddgRes,
      osmRes,
      mmFeedsRes
    ] = await Promise.all([
      serperPromise,
      queryBingEngine(baseQuery, country),
      queryGoogleNewsEngine(baseQuery, rawQuery, country),
      queryWikipediaEngine(baseQuery, rawQuery, country),
      queryDuckDuckGoEngine(baseQuery, country),
      queryOpenStreetMapEngine(baseQuery, country),
      queryMyanmarBurmeseFeeds(rawQuery, baseQuery)
    ]);
    const combined = [
      ...serperRes.results,
      ...bingRes,
      ...googleNewsRes,
      ...osmRes,
      ...wikiRes,
      ...ddgRes,
      ...mmFeedsRes
    ];
    const deduped = deduplicateRawResults(combined);
    const ranked = rankResults(deduped, queryTerms, country).slice(0, 25);
    const enginesUsed = Array.from(
      new Set(
        ranked.map((r) => r.sourceEngine).filter((name) => Boolean(name))
      )
    );
    let engineWarning;
    if (serperRes.status === "invalid_key" && clientKeyProvided) {
      engineWarning = "Your Serper.dev API key was rejected (Invalid Key). Showing live results from other search engines instead.";
    } else if (serperRes.status === "error" && clientKeyProvided) {
      engineWarning = "Google (Serper.dev) was temporarily unreachable. Showing live results from other search engines instead.";
    }
    res.json({
      results: ranked,
      enginesUsed,
      engineWarning,
      serperStatus: serperRes.status
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to complete live web search.";
    res.status(502).json({ error: message });
  }
}
async function handleRewriteQuery(req, res) {
  if (!handlePreflightOrMethod(req, res, "POST")) return;
  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const country = typeof body.country === "string" && body.country.trim() ? body.country.trim() : "Global";
    const category = typeof body.category === "string" ? body.category.trim() : "all";
    if (!query) {
      res.status(400).json({ error: "Query is required." });
      return;
    }
    const localFallback = {
      rewrittenQuery: hasMyanmarUnicode(query) ? expandBurmeseSearchFallback(query, country) : query,
      detectedLanguage: hasMyanmarUnicode(query) ? "mm" : "en"
    };
    const ai = getGeminiClient();
    if (!ai) {
      res.json(localFallback);
      return;
    }
    const candidates = Date.now() < heliumCooldownUntil ? ["gemini-3.5-flash-lite"] : ["gemini-3.5-flash-lite", "gemini-helium"];
    for (const model of candidates) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            store: false,
            ...model === "gemini-helium" ? { generation_config: { thinking_level: "minimal" } } : {},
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
          }),
          3e3,
          model
        );
        const raw = interaction.output_text?.trim();
        if (raw) {
          res.json(JSON.parse(raw));
          return;
        }
      } catch {
        if (model === "gemini-helium") {
          heliumCooldownUntil = Date.now() + 10 * 60 * 1e3;
        }
      }
    }
    res.json(localFallback);
  } catch {
    res.status(200).json({ rewrittenQuery: "", detectedLanguage: "en" });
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
    let summary = "";
    let usedModel = "Gemini";
    let lastError = null;
    const candidates = Date.now() < heliumCooldownUntil ? ["gemini-3.5-flash-lite"] : ["gemini-3.5-flash-lite", "gemini-helium"];
    for (const candidate of candidates) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: candidate,
            store: false,
            ...candidate === "gemini-helium" ? { generation_config: { thinking_level: "minimal" } } : {},
            system_instruction: systemInstruction,
            input: prompt
          }),
          9e3,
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
        if (candidate === "gemini-helium") {
          heliumCooldownUntil = Date.now() + 10 * 60 * 1e3;
        }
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
function setNoStoreHeaders(res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Surrogate-Control", "no-store");
}
var KILL_SWITCH_SW = `/* HostHub Service Worker Reset */
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      try {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      } catch (e) {}
      try {
        await self.registration.unregister();
      } catch (e) {}
      try {
        var clientList = await self.clients.matchAll({ type: 'window' });
        clientList.forEach(function (client) {
          if (client.navigate) {
            client.navigate(client.url);
          }
        });
      } catch (e) {}
    })()
  );
});
`;
var REGISTER_SW_RESET = `/* HostHub legacy SW unregister helper */
try {
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    });
  }
  if ('caches' in window && window.caches.keys) {
    window.caches.keys().then(function (keys) {
      keys.forEach(function (k) { window.caches.delete(k); });
    });
  }
} catch (e) {}
`;
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.set("etag", false);
  app.use(express.json({ limit: "2mb" }));
  app.get(["/sw.js", "/dev-sw.js", "/service-worker.js"], (_req, res) => {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    setNoStoreHeaders(res);
    res.send(KILL_SWITCH_SW);
  });
  app.get("/registerSW.js", (_req, res) => {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    setNoStoreHeaders(res);
    res.send(REGISTER_SW_RESET);
  });
  app.get(/^\/workbox-[^/]+\.js$/, (_req, res) => {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    setNoStoreHeaders(res);
    res.send("/* Legacy Workbox script retired */");
  });
  app.use("/api", (req, res, next) => {
    setNoStoreHeaders(res);
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get("/api/health", (req, res) => {
    handleHealth(req, res);
  });
  app.post("/api/search", async (req, res) => {
    await handleLiveSearch(req, res);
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
        setNoStoreHeaders(res);
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use((req, res, next) => {
      if (!req.path.startsWith("/api/") && !req.path.includes("/.vite/")) {
        const origSetHeader = res.setHeader.bind(res);
        res.setHeader = ((name, value) => {
          const lower = name.toLowerCase();
          if (lower === "etag") return res;
          if (lower === "cache-control") {
            return origSetHeader(
              "Cache-Control",
              "no-store, no-cache, must-revalidate, proxy-revalidate"
            );
          }
          return origSetHeader(name, value);
        });
        setNoStoreHeaders(res);
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          etag: false,
          lastModified: false,
          setHeaders(res, filePath) {
            const normalized = filePath.replace(/\\/g, "/");
            if (normalized.includes("/assets/") && /\.[a-zA-Z0-9_-]{8,}\.(js|css|png|svg|woff2?)$/i.test(normalized)) {
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            } else {
              setNoStoreHeaders(res);
            }
          }
        })
      );
      app.get("*", (req, res) => {
        if (req.path.startsWith("/api/")) {
          res.status(404).json({ error: "API route not found" });
          return;
        }
        setNoStoreHeaders(res);
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HostHub server listening on http://localhost:${PORT}`);
  });
}
startServer();
