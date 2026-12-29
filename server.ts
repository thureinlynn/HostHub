import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { buildGroundedRagFallback } from './src/search/rag';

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
    const contextListings = Array.isArray(req.body?.contextListings)
      ? req.body.contextListings.slice(0, 14)
      : [];
    const matchedGroups = Array.isArray(req.body?.matchedGroups)
      ? req.body.matchedGroups.slice(0, 8)
      : [];
    const websiteKnowledge =
      req.body?.websiteKnowledge && typeof req.body.websiteKnowledge === 'object'
        ? req.body.websiteKnowledge
        : {};
    const history = Array.isArray(req.body?.conversationHistory)
      ? req.body.conversationHistory.slice(-6)
      : [];

    const systemInstruction = [
      'You are HostHub AI Search Assistant — a RAG (Retrieval-Augmented Generation) assistant embedded directly inside the HostHub US Burmese Services Search Engine.',
      'Your job is to answer user questions about Burmese-owned & Burmese-speaking services in the US AND help users understand and navigate the HostHub website.',
      'STRICT GROUNDING RULES:',
      '1. Only cite businesses, addresses, phone numbers, hours, websites, ratings, reviews, and community groups explicitly provided in RETRIEVED_LISTINGS, RETRIEVED_GROUPS, or WEBSITE_KNOWLEDGE below.',
      '2. NEVER invent or guess phone numbers, street addresses, URLs, business names, or hours that do not appear in the retrieved context.',
      '3. When recommending businesses, include their exact slug in recommendedSlugs (copied verbatim from RETRIEVED_LISTINGS, max 4 items) so the UI renders interactive cards right beneath your answer.',
      '4. If the user asks how to use HostHub (e.g. creating/editing a business page, groups, saved favorites, language/dark settings, requesting a state), answer clearly using WEBSITE_KNOWLEDGE and optionally set suggestedRoute to one of: "pages", "groups", "saved", "settings", "profile". Otherwise set suggestedRoute to null.',
      '5. Respond in warm, concise plain prose or crisp short bullets (max ~110 words). Use plain text only—do not use Markdown asterisks (**bold**) or backticks (`code`).',
      language === 'mm'
        ? '6. IMPORTANT: The user has selected Burmese (Myanmar) language mode — write your answer and followUpQuestions in natural Burmese (Myanmar Unicode), while keeping slugs exact.'
        : '6. Reply in the same language as the user query (Burmese/Myanmar if they asked in Burmese, otherwise English). Provide 2–3 helpful short followUpQuestions.',
      `7. If no retrieved listing directly matches what the user wants in state scope "${selectedState}", honestly state that it is not listed yet and suggest browsing All Active Regions or adding it via Pages -> + Create Page.`,
    ].join('\n');

    const ragPrompt = [
      `ACTIVE STATE SCOPE: ${selectedState}`,
      `WEBSITE_KNOWLEDGE: ${JSON.stringify(websiteKnowledge)}`,
      `RETRIEVED_LISTINGS (${contextListings.length}): ${JSON.stringify(contextListings)}`,
      `RETRIEVED_GROUPS (${matchedGroups.length}): ${JSON.stringify(matchedGroups)}`,
      history.length > 0 ? `CONVERSATION_HISTORY: ${JSON.stringify(history)}` : '',
      `CURRENT USER QUERY: ${query}`,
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
          ? { generation_config: { thinking_level: 'minimal' } }
          : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: {
                type: 'string',
                description: 'Helpful, grounded RAG response answering the user question.',
              },
              recommendedSlugs: {
                type: 'array',
                items: { type: 'string' },
                description:
                  'Verbatim slug strings from RETRIEVED_LISTINGS (up to 4) that best match the user query.',
              },
              followUpQuestions: {
                type: 'array',
                items: { type: 'string' },
                description: '2-3 concise follow-up questions the user can click next.',
              },
              suggestedRoute: {
                type: 'string',
                description:
                  'Optional HostHub section if helpful: pages, groups, saved, settings, profile, or empty string if none.',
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

      const parsed = JSON.parse(rawJson) as {
        answer?: string;
        recommendedSlugs?: unknown;
        followUpQuestions?: unknown;
        suggestedRoute?: unknown;
      };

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

      return {
        answer: cleanAnswer,
        recommendedSlugs,
        followUpQuestions,
        suggestedRoute,
        retrievedCount: contextListings.length,
        model: modelId === 'gemini-helium' ? 'Gemini Helium' : 'Gemini 3.5 Flash Lite',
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
      for (const candidateModel of ['gemini-3.5-flash-lite', 'gemini-helium'] as const) {
        try {
          const result = await withTimeout(runModelRag(candidateModel), 9000, candidateModel);
          if (result.answer) {
            res.json(result);
            return;
          }
        } catch (err) {
          console.warn(`[HostHub RAG] ${candidateModel} unavailable:`, err instanceof Error ? err.message : err);
        }
      }
    }

    const groundedFallback = buildGroundedRagFallback({
      query,
      language,
      selectedState,
      contextListings,
      matchedGroups,
    });
    res.json({
      ...groundedFallback,
      retrievedCount: contextListings.length,
      model: 'HostHub Grounded RAG',
    });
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
