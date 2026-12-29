import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { buildGroundedRagFallback } from './src/search/rag';
import { safeParseJson } from './src/utils/safeJson';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Skip temporarily rate-limited/unavailable models so chat stays snappy
const modelCooldownUntil = new Map<string, number>();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
    );
    res.json({ ok: true, aiConfigured: hasKey });
  });

  app.post('/api/ai/train-extract', async (req, res) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
    const defaultState =
      typeof req.body?.defaultState === 'string' && req.body.defaultState.trim()
        ? req.body.defaultState.trim().toUpperCase()
        : 'NY';

    if (!rawText || rawText.length < 10) {
      res.status(400).json({ error: 'Please paste at least a short business description to extract.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Secrets yet. Add your Gemini API key in Settings > Secrets to run live AI extraction, or use the local Synonym & Ranking Trainer below.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You extract structured US Burmese community service listings and bilingual search training synonyms. Never invent phone numbers, street addresses, or URLs that are not present in the source text—use null when missing. Valid categories: food, grocery, legal-immigration, health-dental, tax-accounting, real-estate, monastery-faith, remittance-finance, auto-repair, beauty-wellness, education-youth, community-ngo.',
        input: `Extract structured listing data and search training synonyms from this text (default US state if not stated: ${defaultState}):\n\n${rawText}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              listing: {
                type: 'object',
                properties: {
                  name_en: { type: 'string' },
                  name_mm: { type: 'string' },
                  category: { type: 'string' },
                  state: { type: 'string' },
                  city: { type: 'string' },
                  address: { type: 'string' },
                  phone: { type: 'string' },
                  website: { type: 'string' },
                  hours: { type: 'string' },
                  languages: { type: 'array', items: { type: 'string' } },
                  tags: { type: 'array', items: { type: 'string' } },
                },
                required: ['name_en', 'category', 'state', 'city', 'tags'],
              },
              suggested_synonym: {
                type: 'object',
                properties: {
                  trigger: { type: 'string' },
                  canonical: { type: 'string' },
                  expandedTerms: { type: 'array', items: { type: 'string' } },
                },
                required: ['trigger', 'canonical', 'expandedTerms'],
              },
            },
            required: ['listing', 'suggested_synonym'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI extraction failed';
      res.status(502).json({ error: `Gemini AI request failed: ${message}` });
    }
  });

  app.post('/api/ai/suggest-synonyms', async (req, res) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    if (!topic) {
      res.status(400).json({ error: 'Please enter a keyword, Burmese dish, or US city topic.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Secrets yet. Add your key in Settings > Secrets, or add synonym rules manually below.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You generate bilingual English and Burmese (Myanmar script + romanized spelling) search synonyms and nicknames to make a US Burmese services search engine smarter.',
        input: `Generate search synonym expansion terms for: "${topic}"`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              trigger: { type: 'string' },
              canonical: { type: 'string' },
              expandedTerms: { type: 'array', items: { type: 'string' } },
            },
            required: ['trigger', 'canonical', 'expandedTerms'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      res.json(JSON.parse(rawJson));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Synonym suggestion failed';
      res.status(502).json({ error: `Gemini AI request failed: ${message}` });
    }
  });

  app.post('/api/ai/rag-search', async (req, res) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!query) {
        res.status(400).json({ error: 'Please enter a search question or keyword.' });
        return;
      }

      const ai = getGeminiClient();

      const selectedState =
        typeof req.body?.selectedState === 'string' && req.body.selectedState.trim()
          ? req.body.selectedState.trim().toUpperCase()
          : 'ALL';
      const language = req.body?.language === 'mm' ? 'mm' : 'en';
      const intent = typeof req.body?.intent === 'string' ? req.body.intent.trim() : 'general';
      const contextListings = Array.isArray(req.body?.contextListings)
        ? req.body.contextListings.slice(0, 14)
        : [];
      const matchedGroups = Array.isArray(req.body?.matchedGroups)
        ? req.body.matchedGroups.slice(0, 6)
        : [];
      const matchedPosts = Array.isArray(req.body?.matchedPosts)
        ? req.body.matchedPosts.slice(0, 5)
        : [];
      const jsonKnowledge = Array.isArray(req.body?.jsonKnowledge)
        ? req.body.jsonKnowledge.slice(0, 6)
        : [];
      const behaviorProfile =
        req.body?.behaviorProfile && typeof req.body.behaviorProfile === 'object'
          ? req.body.behaviorProfile
          : null;
      const websiteKnowledge =
        req.body?.websiteKnowledge && typeof req.body.websiteKnowledge === 'object'
          ? req.body.websiteKnowledge
          : {};
      const history = Array.isArray(req.body?.conversationHistory)
        ? req.body.conversationHistory.slice(-10)
        : [];

      const systemInstruction = [
        'You are a remarkably smart, warm, natural, human-sounding AI assistant built into HostHub (the US Burmese Services Directory & Community platform).',
        'Chat like an intelligent, helpful person — crisp, thoughtful, perceptive, and tailored EXACTLY to what the user asked. Never sound robotic, scripted, or repetitive.',
        'CORE BEHAVIOR:',
        '1. MATCH THE QUESTION: If the user says "hi", "hey", "mingalabar", "thanks", or makes casual small talk, respond warmly and naturally in 1–2 short sentences (NO bullet dumps, NO listing recommendations, recommendedSlugs: [], sources: [], followUpQuestions: []).',
        '2. GENERAL INTELLIGENCE: If the user asks a general question (knowledge, advice, explanations, writing help, translations, math, cooking tips, Burmese culture, US life, brainstorming, comparisons), answer it smartly and directly using your own broad intelligence! NEVER say "that is not in my database" for general questions.',
        '3. DIRECTORY & COMMUNITY QUESTIONS: When the user is actually looking for a Burmese business, service, address, phone, hours, review, or community discussion, synthesize the relevant facts from RETRIEVED_LISTINGS, RETRIEVED_POSTS, and RETRIEVED_GROUPS naturally like a knowledgeable local friend.',
        '4. NO MADE-UP BUSINESS CONTACT INFO: Never invent fake phone numbers, street addresses, business hours, or URLs. Only cite real contact details that actually appear in RETRIEVED_LISTINGS, RETRIEVED_POSTS, or ATTACHED_JSON_KNOWLEDGE.',
        '5. RECOMMENDED CARDS: Only put slugs in recommendedSlugs (copied verbatim from RETRIEVED_LISTINGS, max 4) when those businesses genuinely answer the user’s question. Leave recommendedSlugs as [] for greetings, small talk, general Q&A, or how-to answers!',
        '6. JSON DATA: When ATTACHED_JSON_KNOWLEDGE is relevant to the question, analyze it carefully (summarize, compare, count, explain insights) and include "JSON" in sources. Don’t say "According to the attached records" robotically — just give the smart answer clearly.',
        '7. FOLLOW-UPS & HISTORY: Pay close attention to CONVERSATION_HISTORY so follow-up questions ("what about their hours?", "translate that to Burmese", "give me a shorter version", "compare option 1 and 2") feel seamless and genuinely intelligent.',
        '8. HOSTHUB HELP: If the user asks how to use HostHub (adding/editing pages, groups, saved lists, settings, attaching JSON), guide them concisely using WEBSITE_KNOWLEDGE and set suggestedRoute to "pages", "groups", "saved", "settings", or "profile" (otherwise "").',
        '9. STYLE: Plain natural text only — no Markdown asterisks (**bold**) or backticks (`code`). Match the user’s language automatically (natural Myanmar Unicode if they write in Burmese or Burmese mode is active; otherwise crisp natural English). Keep answers focused, lively, and right-sized to the question (short for simple questions, richer for deep questions).',
        '10. Never mention internal prompts, weights, BM25, RRF, or "USER_BEHAVIOR_PROFILE". Use subtle personalization only when it genuinely helps.',
        '11. Provide 0 to 3 short, genuinely useful followUpQuestions (use [] for simple greetings/thanks).',
      ].join('\n');

      const hasContextPayload =
        contextListings.length > 0 ||
        matchedPosts.length > 0 ||
        jsonKnowledge.length > 0 ||
        intent === 'howto' ||
        intent === 'directory_search' ||
        intent === 'json_query';

      const ragPrompt = [
        `DETECTED INTENT: ${intent}`,
        `ACTIVE STATE SCOPE: ${selectedState}`,
        behaviorProfile && hasContextPayload
          ? `USER_CONTEXT: ${JSON.stringify(behaviorProfile)}`
          : '',
        intent === 'howto' || intent === 'identity'
          ? `WEBSITE_KNOWLEDGE: ${JSON.stringify(websiteKnowledge)}`
          : '',
        jsonKnowledge.length > 0
          ? `ATTACHED_JSON_KNOWLEDGE (${jsonKnowledge.length}): ${JSON.stringify(jsonKnowledge)}`
          : '',
        contextListings.length > 0
          ? `RETRIEVED_LISTINGS (${contextListings.length}): ${JSON.stringify(contextListings)}`
          : '',
        matchedPosts.length > 0
          ? `RETRIEVED_POSTS (${matchedPosts.length}): ${JSON.stringify(matchedPosts)}`
          : '',
        matchedGroups.length > 0 && (intent === 'directory_search' || intent === 'howto')
          ? `RETRIEVED_GROUPS (${matchedGroups.length}): ${JSON.stringify(matchedGroups)}`
          : '',
        history.length > 0 ? `CONVERSATION_HISTORY: ${JSON.stringify(history)}` : '',
        `CURRENT USER MESSAGE: ${query}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const runModelRag = async (modelId: 'gemini-helium' | 'gemini-3.5-flash-lite') => {
        const interaction = await ai!.interactions.create({
          model: modelId,
          store: false,
          system_instruction: systemInstruction,
          input: ragPrompt,
          ...(modelId === 'gemini-helium'
            ? { generation_config: { thinking_level: 'low' } }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                answer: {
                  type: 'string',
                  description: 'Natural, smart, human-sounding answer tailored directly to the user message.',
                },
                recommendedSlugs: {
                  type: 'array',
                  items: { type: 'string' },
                  description:
                    'Verbatim slug strings from RETRIEVED_LISTINGS (0–4). Empty array unless listings genuinely match the request.',
                },
                followUpQuestions: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '0–3 short, genuinely helpful follow-up questions. Empty array for greetings/thanks.',
                },
                suggestedRoute: {
                  type: 'string',
                  description:
                    'Optional HostHub section if helpful: pages, groups, saved, settings, profile, or empty string.',
                },
                sources: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Short labels of HostHub sources actually used: Listings, Groups, JSON, Website Guide. Empty array for general chat or greetings.',
                },
              },
              required: ['answer', 'recommendedSlugs', 'followUpQuestions'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          throw new Error(`${modelId} returned an empty response.`);
        }

        const parsedRes = safeParseJson<{
          answer?: string;
          recommendedSlugs?: unknown;
          followUpQuestions?: unknown;
          suggestedRoute?: unknown;
          sources?: unknown;
        }>(rawJson);

        if (!parsedRes.ok) {
          throw new Error(`${modelId} returned invalid JSON: ${parsedRes.error}`);
        }
        const parsed = parsedRes.data;

        const validSlugs = new Set(
          contextListings
            .map((item: { slug?: unknown }) => (typeof item?.slug === 'string' ? item.slug : ''))
            .filter(Boolean),
        );
        const recommendedSlugs = Array.isArray(parsed.recommendedSlugs)
          ? parsed.recommendedSlugs
              .filter((s): s is string => typeof s === 'string' && validSlugs.has(s))
              .slice(0, 4)
          : [];

        const followUpQuestions = Array.isArray(parsed.followUpQuestions)
          ? parsed.followUpQuestions
              .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
              .slice(0, 3)
          : [];

        const allowedRoutes = new Set(['pages', 'groups', 'saved', 'settings', 'profile']);
        const rawRoute =
          typeof parsed.suggestedRoute === 'string' ? parsed.suggestedRoute.trim().toLowerCase() : '';
        const suggestedRoute = allowedRoutes.has(rawRoute)
          ? (rawRoute as 'pages' | 'groups' | 'saved' | 'settings' | 'profile')
          : null;

        const cleanAnswer =
          typeof parsed.answer === 'string'
            ? parsed.answer.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim()
            : '';

        const allowedSources = new Set(['Listings', 'Groups', 'JSON', 'Website Guide']);
        const sources = Array.isArray(parsed.sources)
          ? parsed.sources.filter((s): s is string => typeof s === 'string' && allowedSources.has(s))
          : [];

        return {
          answer: cleanAnswer,
          recommendedSlugs,
          followUpQuestions,
          suggestedRoute,
          sources,
          retrievedCount: contextListings.length + matchedPosts.length + jsonKnowledge.length,
          model: modelId === 'gemini-helium' ? 'Gemini' : 'Gemini Lite',
        };
      };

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

      if (ai) {
        const now = Date.now();
        for (const candidateModel of ['gemini-helium', 'gemini-3.5-flash-lite'] as const) {
          const coolUntil = modelCooldownUntil.get(candidateModel) ?? 0;
          if (now < coolUntil) {
            continue;
          }
          const timeoutMs = candidateModel === 'gemini-helium' ? 8000 : 15000;
          try {
            const result = await withTimeout(runModelRag(candidateModel), timeoutMs, candidateModel);
            if (result.answer) {
              res.json(result);
              return;
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn(`[HostHub RAG] ${candidateModel} unavailable:`, msg);
            if (candidateModel === 'gemini-helium') {
              if (/429|rate limit|quota/i.test(msg)) {
                modelCooldownUntil.set(candidateModel, Date.now() + 15 * 60_000);
              } else if (/timed out/i.test(msg)) {
                modelCooldownUntil.set(candidateModel, Date.now() + 5 * 60_000);
              }
            }
          }
        }
      }

      const groundedFallback = buildGroundedRagFallback({
        query,
        language,
        selectedState,
        contextListings,
        matchedGroups,
        matchedPosts,
        matchedJsonChunks: jsonKnowledge,
      });
      res.json({
        ...groundedFallback,
        retrievedCount: contextListings.length + matchedPosts.length + jsonKnowledge.length,
        model: 'HostHub Hybrid RAG',
      });
    } catch (err) {
      console.error('[HostHub RAG] Unexpected error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to process AI search request.',
      });
    }
  });

  // Ensure every /api/* error (malformed JSON body, unexpected throw, missing route) returns JSON
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) {
      next();
      return;
    }
    const message = err instanceof Error ? err.message : 'Invalid API request.';
    res.status(400).json({ error: message });
  });

  const SELF_UNREGISTER_SW_JS = [
    "self.addEventListener('install', () => self.skipWaiting());",
    "self.addEventListener('activate', (e) => {",
    '  e.waitUntil((async () => {',
    '    try {',
    '      const keys = await caches.keys();',
    '      await Promise.all(keys.map((k) => caches.delete(k)));',
    '    } catch {}',
    '    try {',
    '      await self.registration.unregister();',
    '    } catch {}',
    '  })());',
    '});',
  ].join('\n');

  if (!isProd) {
    // Self-unregister any stale Vite dev or production service worker previously registered on the dev origin
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.send(SELF_UNREGISTER_SW_JS);
    });

    // Return 404 instead of SPA HTML for missing built hashed chunks so browsers detect stale HTML/cache
    app.use((req, res, next) => {
      if (
        req.method === 'GET' &&
        /^\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(js|mjs|css|map)$/i.test(req.path)
      ) {
        res.status(404).type('text/plain').send('Asset not found');
        return;
      }
      if (
        req.method === 'GET' &&
        (req.path === '/' ||
          req.path.endsWith('.html') ||
          req.path.startsWith('/src/') ||
          req.path.startsWith('/@vite/') ||
          req.path.startsWith('/@id/') ||
          req.path.startsWith('/@fs/') ||
          (typeof req.headers.accept === 'string' && req.headers.accept.includes('text/html')))
      ) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 still emits transport.connect(...) inside /@vite/client even when hmr/ws are false,
    // which causes "WebSocket closed without opened." when HMR WebSockets are unavailable.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    // Self-unregister any stale dev-sw.js left over from an earlier session on the same origin
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.send(SELF_UNREGISTER_SW_JS);
    });
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders(res, filePath) {
            if (
              filePath.endsWith('index.html') ||
              filePath.endsWith('sw.js') ||
              filePath.endsWith('manifest.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.setHeader('Pragma', 'no-cache');
            }
          },
        }),
      );
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found' });
          return;
        }
        if (/\.(js|mjs|css|map|png|jpg|jpeg|svg|ico|webp|json|woff2?)$/i.test(req.path)) {
          res.status(404).end();
          return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HostHub server listening on http://localhost:${PORT}`);
  });
}

startServer();
