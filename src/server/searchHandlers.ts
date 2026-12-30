import { GoogleGenAI } from '@google/genai';

export interface ApiRequestLike {
  method?: string;
  body?: unknown;
}

export interface ApiResponseLike {
  status: (code: number) => ApiResponseLike;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
  end?: () => unknown;
}

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getSerperApiKey(clientKey?: unknown): string {
  if (typeof clientKey === 'string' && clientKey.trim()) {
    return clientKey.trim();
  }
  const envKey = process.env.SERPER_API_KEY?.trim() || '';
  if (!envKey || envKey === 'MY_SERPER_API_KEY') {
    return '';
  }
  return envKey;
}

function readJsonBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return {};
}

function handlePreflightOrMethod(
  req: ApiRequestLike,
  res: ApiResponseLike,
  allowedMethod: 'GET' | 'POST',
): boolean {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Allow', `${allowedMethod}, OPTIONS`);
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return false;
  }
  if (req.method && req.method.toUpperCase() !== allowedMethod) {
    res.setHeader?.('Allow', allowedMethod);
    res.status(405).json({ error: `Method ${req.method} not allowed. Use ${allowedMethod}.` });
    return false;
  }
  return true;
}

export function handleHealth(req: ApiRequestLike, res: ApiResponseLike): void {
  if (!handlePreflightOrMethod(req, res, 'GET')) return;
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiApiKey()),
    serverSerperConfigured: Boolean(getSerperApiKey()),
  });
}

export async function handleSerperSearch(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const gl = typeof body.gl === 'string' && body.gl.trim() ? body.gl.trim().toLowerCase() : undefined;
    const serperKey = getSerperApiKey(body.clientSerperKey);

    if (!query) {
      res.status(400).json({ error: 'Search query cannot be empty.' });
      return;
    }

    if (!serperKey) {
      res.status(400).json({
        code: 'MISSING_SERPER_KEY',
        error:
          'Serper.dev API key is not configured. Add your key in Settings or switch to Demo Mode.',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const payload: Record<string, unknown> = {
      q: query,
      num: 15,
    };
    if (gl) {
      payload.gl = gl;
    }

    const upstream = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': serperKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      const statusCode = upstream.status === 401 || upstream.status === 403 ? 401 : 502;
      res.status(statusCode).json({
        error:
          statusCode === 401
            ? 'Invalid Serper.dev API key. Please check your key in Settings.'
            : `Serper.dev returned status ${upstream.status}${errText ? `: ${errText.slice(0, 180)}` : '.'}`,
      });
      return;
    }

    const data = (await upstream.json()) as {
      organic?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        position?: number;
        date?: string;
      }>;
    };

    const results = Array.isArray(data.organic)
      ? data.organic
          .filter((item) => Boolean(item && item.title && item.link))
          .map((item, idx) => ({
            title: String(item.title ?? ''),
            link: String(item.link ?? ''),
            snippet: String(item.snippet ?? ''),
            position: typeof item.position === 'number' ? item.position : idx + 1,
            date: typeof item.date === 'string' ? item.date : undefined,
          }))
      : [];

    res.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to complete Serper search.';
    res.status(502).json({ error: message });
  }
}

export async function handleRewriteQuery(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : 'Global';
    const category = typeof body.category === 'string' ? body.category.trim() : 'all';

    if (!query) {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Secrets yet.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      generation_config: { thinking_level: 'minimal' },
      system_instruction: [
        'You optimize search queries for HostHub, a Myanmar-focused meta-search engine for the global Myanmar diaspora.',
        'Given a user query (in English, Burmese Unicode, or mixed), rewrite it into concise, high-signal Google search keywords without adding boolean operators (HostHub appends Myanmar/country clauses separately).',
        'Translate Burmese-only concepts into clean bilingual English + key Burmese terms when helpful (e.g., "နယူးယောက် ရှေ့နေ" -> "immigration lawyer New York", "တိုကျို ဆေးခန်း" -> "medical clinic doctor Tokyo").',
        'Keep proper nouns, cities, and visa types intact.',
      ].join(' '),
      input: JSON.stringify({ query, country, category }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            rewrittenQuery: { type: 'string' },
            detectedLanguage: { type: 'string', enum: ['en', 'mm', 'mixed'] },
            intentNote: { type: 'string' },
          },
          required: ['rewrittenQuery', 'detectedLanguage'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Gemini returned an empty query rewrite.' });
      return;
    }
    res.json(JSON.parse(raw));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Query rewrite failed.';
    res.status(502).json({ error: message });
  }
}

export async function handleSummarizeResults(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : 'Global';
    const language = body.language === 'mm' ? 'mm' : 'en';
    const results = Array.isArray(body.results) ? body.results.slice(0, 8) : [];

    if (!query || results.length === 0) {
      res.status(400).json({ error: 'Query and at least one filtered result are required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets yet. Add a Gemini API key to enable AI Quick Summaries.',
      });
      return;
    }

    const sourcesText = results
      .map(
        (item: { position?: number; title?: string; domain?: string; snippet?: string }, i: number) => {
          const idx = typeof item.position === 'number' ? item.position : i + 1;
          return `[${idx}] ${item.title ?? ''} (${item.domain ?? ''})\n${item.snippet ?? ''}`;
        },
      )
      .join('\n\n');

    const systemInstruction = [
      'You write the "AI Quick Summary" card for HostHub, a Myanmar diaspora meta-search engine.',
      'Synthesize ONLY facts present in the numbered search results below.',
      'Keep it crisp, practical, and scannable (2–3 concise sentences or bullet points max).',
      'Always cite sources inline using exact bracket numbers like [1], [2] corresponding to the numbered results.',
      'Do NOT invent phone numbers, prices, URLs, or facts outside the snippets.',
      language === 'mm'
        ? 'OUTPUT LANGUAGE: Write clearly and concisely in Myanmar Unicode (မြန်မာဘာသာ), keeping essential English terms (e.g. TPS, HDB, NHS, S Pass) where helpful.'
        : 'OUTPUT LANGUAGE: Write clearly and concisely in English.',
    ].join('\n');

    const prompt = [
      `User search: "${query}"`,
      `Selected region: ${country}`,
      '',
      'Filtered search results:',
      sourcesText,
    ].join('\n');

    const withTimeout = <T>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          },
        );
      });

    let summary = '';
    let usedModel = 'Gemini';
    let lastError: unknown = null;

    for (const candidate of ['gemini-helium', 'gemini-3.5-flash-lite'] as const) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: candidate,
            store: false,
            ...(candidate === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' } }
              : {}),
            system_instruction: systemInstruction,
            input: prompt,
          }),
          16000,
          candidate,
        );
        const text = interaction.output_text?.trim() || '';
        if (text) {
          summary = text;
          usedModel = candidate === 'gemini-helium' ? 'Gemini' : 'Gemini Lite';
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (!summary) {
      const msg = lastError instanceof Error ? lastError.message : 'Gemini returned an empty summary.';
      res.status(502).json({ error: msg });
      return;
    }

    const citedPositions = Array.from(
      new Set(
        Array.from(summary.matchAll(/\[(\d+)\]/g))
          .map((m) => Number(m[1]))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= results.length),
      ),
    );

    res.json({
      summary,
      language,
      citedPositions,
      model: usedModel,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate summary.';
    res.status(502).json({ error: `Gemini summary failed: ${message}` });
  }
}
