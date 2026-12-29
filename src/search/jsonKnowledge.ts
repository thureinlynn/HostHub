import { safeParseJson } from '../utils/safeJson';
import { normalizeText } from './normalize';

export interface RagJsonChunk {
  id: string;
  sourceName: string;
  title: string;
  text: string;
  tags: string[];
}

export interface RagJsonDocument {
  id: string;
  name: string;
  uploadedAt: string;
  recordCount: number;
  chunks: RagJsonChunk[];
}

export const JSON_DOCS_STORAGE_KEY = 'hosthub_rag_json_docs_v1';
const MAX_JSON_BYTES = 260_000;
const MAX_CHUNKS_PER_DOC = 80;
const MAX_DOCS = 6;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function summarizeRecord(obj: Record<string, unknown>, fallbackTitle: string): {
  title: string;
  text: string;
  tags: string[];
} {
  const titleKeys = ['name_en', 'name', 'title', 'label', 'heading', 'id', 'slug', 'topic'];
  let title = fallbackTitle;
  for (const k of titleKeys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) {
      title = v.trim().slice(0, 90);
      break;
    }
  }

  const parts: string[] = [];
  const tags: string[] = [];
  for (const [key, val] of Object.entries(obj)) {
    if (val === null || val === undefined || val === '') continue;
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      parts.push(`${key}: ${String(val).slice(0, 180)}`);
      if (key === 'category' || key === 'state' || key === 'city' || key === 'type') {
        tags.push(String(val).toLowerCase());
      }
    } else if (Array.isArray(val)) {
      const flat = val
        .slice(0, 8)
        .map((x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : JSON.stringify(x)))
        .join(', ');
      if (flat) {
        parts.push(`${key}: ${flat.slice(0, 220)}`);
        if (key === 'tags' || key === 'keywords' || key === 'languages') {
          for (const item of val.slice(0, 6)) {
            if (typeof item === 'string' && item.trim()) tags.push(item.trim().toLowerCase());
          }
        }
      }
    } else if (isRecord(val)) {
      parts.push(`${key}: ${JSON.stringify(val).slice(0, 220)}`);
    }
    if (parts.join(' | ').length > 680) break;
  }

  return {
    title,
    text: parts.join(' | ').slice(0, 720),
    tags: Array.from(new Set(tags)).slice(0, 10),
  };
}

/**
 * Checks whether raw text looks like a JSON document/array the user pasted directly
 * into the chatbot composer.
 */
export function looksLikeJsonInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 4) return false;
  if (!(trimmed.startsWith('{') && trimmed.endsWith('}')) && !(trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    return false;
  }
  return safeParseJson(trimmed).ok;
}

/**
 * Safely parses any JSON string (array, nested object, exported HostHub data, menus,
 * FAQs, or custom records) into compact searchable RAG chunks.
 */
export function ingestJsonDocument(
  name: string,
  rawText: string,
): { ok: true; doc: RagJsonDocument } | { ok: false; error: string } {
  if (!rawText || rawText.length > MAX_JSON_BYTES) {
    return {
      ok: false,
      error: `JSON must be under ${Math.round(MAX_JSON_BYTES / 1000)} KB so it can be indexed quickly.`,
    };
  }

  const parsed = safeParseJson<unknown>(rawText);
  if (!parsed.ok) {
    return { ok: false, error: `Invalid JSON: ${parsed.error}` };
  }

  const docId = `json-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = name.trim() || 'attached-data.json';
  const chunks: RagJsonChunk[] = [];
  const data = parsed.data;

  if (Array.isArray(data)) {
    data.slice(0, MAX_CHUNKS_PER_DOC).forEach((item, idx) => {
      if (isRecord(item)) {
        const s = summarizeRecord(item, `${cleanName} #${idx + 1}`);
        chunks.push({ id: `${docId}-${idx}`, sourceName: cleanName, ...s });
      } else {
        chunks.push({
          id: `${docId}-${idx}`,
          sourceName: cleanName,
          title: `${cleanName} #${idx + 1}`,
          text: String(item).slice(0, 500),
          tags: ['json'],
        });
      }
    });
  } else if (isRecord(data)) {
    const entries = Object.entries(data);
    // Detect wrapper objects containing record arrays like { listings: [...] } or { data: [...] }
    const arrayEntries = entries.filter(([, v]) => Array.isArray(v) && (v as unknown[]).length > 0);
    if (arrayEntries.length > 0 && arrayEntries.length <= 4 && entries.length <= 6) {
      for (const [groupKey, arr] of arrayEntries) {
        (arr as unknown[]).slice(0, Math.floor(MAX_CHUNKS_PER_DOC / arrayEntries.length)).forEach((item, idx) => {
          if (isRecord(item)) {
            const s = summarizeRecord(item, `${groupKey} #${idx + 1}`);
            chunks.push({
              id: `${docId}-${groupKey}-${idx}`,
              sourceName: cleanName,
              title: s.title,
              text: s.text,
              tags: Array.from(new Set([groupKey.toLowerCase(), ...s.tags])),
            });
          } else {
            chunks.push({
              id: `${docId}-${groupKey}-${idx}`,
              sourceName: cleanName,
              title: `${groupKey} #${idx + 1}`,
              text: String(item).slice(0, 500),
              tags: [groupKey.toLowerCase()],
            });
          }
        });
      }
      // Also capture top-level scalar metadata keys
      const scalars: Record<string, unknown> = {};
      for (const [k, v] of entries) {
        if (!Array.isArray(v)) scalars[k] = v;
      }
      if (Object.keys(scalars).length > 0) {
        const s = summarizeRecord(scalars, `${cleanName} summary`);
        chunks.unshift({ id: `${docId}-meta`, sourceName: cleanName, ...s });
      }
    } else {
      const s = summarizeRecord(data, cleanName);
      chunks.push({ id: `${docId}-root`, sourceName: cleanName, ...s });
    }
  } else {
    chunks.push({
      id: `${docId}-value`,
      sourceName: cleanName,
      title: cleanName,
      text: String(data).slice(0, 500),
      tags: ['json'],
    });
  }

  if (chunks.length === 0) {
    return { ok: false, error: 'JSON was valid but contained no readable records.' };
  }

  return {
    ok: true,
    doc: {
      id: docId,
      name: cleanName,
      uploadedAt: new Date().toISOString(),
      recordCount: Array.isArray(data) ? data.length : chunks.length,
      chunks: chunks.slice(0, MAX_CHUNKS_PER_DOC),
    },
  };
}

export function loadJsonDocuments(): RagJsonDocument[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(JSON_DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = safeParseJson<RagJsonDocument[]>(raw);
    if (!parsed.ok || !Array.isArray(parsed.data)) return [];
    return parsed.data.slice(0, MAX_DOCS);
  } catch {
    return [];
  }
}

export function saveJsonDocuments(docs: RagJsonDocument[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JSON_DOCS_STORAGE_KEY, JSON.stringify(docs.slice(0, MAX_DOCS)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Ranks chunks across all attached JSON documents using normalized BM25-style
 * term frequency scoring.
 */
export function retrieveJsonChunks(
  docs: RagJsonDocument[],
  queryTokens: string[],
  limit = 6,
): RagJsonChunk[] {
  const allChunks = docs.flatMap((d) => d.chunks);
  if (allChunks.length === 0) return [];
  if (queryTokens.length === 0) return allChunks.slice(0, limit);

  const normalizedTokens = queryTokens.map((t) => normalizeText(t)).filter((t) => t.length >= 2);
  if (normalizedTokens.length === 0) return allChunks.slice(0, limit);

  const N = allChunks.length;
  const haystacks = allChunks.map((c) =>
    normalizeText(`${c.sourceName} ${c.title} ${c.text} ${c.tags.join(' ')}`),
  );

  // Document frequency for IDF weighting
  const df = new Map<string, number>();
  for (const tok of new Set(normalizedTokens)) {
    let count = 0;
    for (const h of haystacks) {
      if (h.includes(tok)) count += 1;
    }
    df.set(tok, count);
  }

  const scored = allChunks.map((chunk, idx) => {
    const hay = haystacks[idx];
    const titleNorm = normalizeText(chunk.title);
    let score = 0;
    for (const tok of normalizedTokens) {
      const docFreq = df.get(tok) ?? 0;
      if (docFreq === 0) continue;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      if (hay.includes(tok)) {
        score += idf * 2.2;
      }
      if (titleNorm.includes(tok)) {
        score += idf * 1.8;
      }
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const hits = scored.filter((s) => s.score > 0).slice(0, limit).map((s) => s.chunk);
  return hits.length > 0 ? hits : allChunks.slice(0, Math.min(3, limit));
}
