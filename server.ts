import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  buildGroundedRagFallback,
  strictDirectorySearch,
} from './src/search/rag';
import type { RagListingContext } from './src/types/rag';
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
      const rawCatalogListings = Array.isArray(req.body?.catalogListings)
        ? req.body.catalogListings.slice(0, 250)
        : Array.isArray(req.body?.contextListings)
          ? req.body.contextListings.slice(0, 120)
          : [];
      const catalogListings: RagListingContext[] = rawCatalogListings.filter(
        (l: unknown): l is RagListingContext =>
          Boolean(l && typeof l === 'object' && typeof (l as RagListingContext).slug === 'string'),
      );
      const catalogGroups = Array.isArray(req.body?.catalogGroups)
        ? req.body.catalogGroups.slice(0, 40)
        : Array.isArray(req.body?.matchedGroups)
          ? req.body.matchedGroups.slice(0, 12)
          : [];
      const catalogPosts = Array.isArray(req.body?.catalogPosts)
        ? req.body.catalogPosts.slice(0, 80)
        : Array.isArray(req.body?.matchedPosts)
          ? req.body.matchedPosts.slice(0, 20)
          : [];
      const jsonKnowledge = Array.isArray(req.body?.jsonKnowledge)
        ? req.body.jsonKnowledge.slice(0, 12)
        : [];
      const history = Array.isArray(req.body?.conversationHistory)
        ? req.body.conversationHistory.slice(-12)
        : [];

      const systemInstruction = [
        'You are a remarkably intelligent, warm, natural, general-purpose AI assistant built into HostHub (a US Burmese community & business directory app).',
        'Think and converse just like Gemini: sharp, helpful, creative, concise when simple, thorough when needed.',
        '',
        'CRITICAL RULES FOR TOOLS & RELEVANCE:',
        '- For everyday conversation, greetings, jokes, explanations, math, coding, writing, cooking recipes, car/tech/shopping/life advice, translations, general culture, or brainstorming: ANSWER DIRECTLY with your own knowledge. Do NOT call any tool and do NOT mention HostHub businesses or listings!',
        '- ONLY call `search_hosthub_directory` when the user specifically wants to find, locate, compare, or get contact details/hours/reviews for real Burmese businesses, restaurants, clinics, doctors, lawyers, monasteries, or services in the US.',
        '- ONLY call `search_community_forum` when the user explicitly asks about HostHub community groups, forum posts, or member discussions.',
        '- ONLY call `search_attached_json` when the user asks about their attached/uploaded JSON file or custom dataset.',
        '- When you DO call a tool, cite only real facts (names, addresses, phones, hours, reviews) returned by the tool. Never invent fake phone numbers, street addresses, hours, or URLs. If a tool returns zero matches, say so honestly and briefly.',
        '',
        'HOSTHUB QUICK GUIDE (only mention if the user asks how to use HostHub):',
        '- Add/edit a business: Business Pages (#/pages) -> "+ Create Page". Edit anytime in Profile (#/profile) or on the page.',
        '- Community discussions: Community Groups (#/groups).',
        '- Bookmarks: Saved Favorites (#/saved) with custom folders.',
        '- Language & theme: Settings (#/settings) for English/Burmese and Light/Dark mode.',
        '- Custom data: Users can attach a .json file with the file button or paste raw JSON right in chat.',
        '',
        `LANGUAGE: Match the language the user actually typed in (English if they write in English, natural Myanmar Unicode if they write in Burmese). Current UI language preference: ${language === 'mm' ? 'Burmese' : 'English'}.`,
        `USER REGION FILTER: ${selectedState === 'ALL' ? 'All active US states' : selectedState}. (Only use this filter when calling search_hosthub_directory if the user did not name a different city/state.)`,
        ...(jsonKnowledge.length > 0
          ? [
              `ATTACHED JSON: The user has ${jsonKnowledge.length} JSON record(s) attached (${Array.from(new Set(jsonKnowledge.map((c: { sourceName?: string }) => c.sourceName).filter(Boolean))).join(', ') || 'attached JSON'}). Whenever the user asks about events, items, rows, prices, dates, or data that could come from their attached file, call \`search_attached_json\` right away.`,
            ]
          : []),
      ].join('\n');

      const tools: Array<Record<string, unknown>> = [
        {
          type: 'function',
          name: 'search_hosthub_directory',
          description:
            'Search HostHub’s US Burmese business & services directory. ONLY call when the user genuinely wants to find, locate, recommend, or look up real Burmese businesses/services (e.g., mohinga restaurant in Queens, TPS lawyer in NYC, Burmese dentist, monastery, auto shop, hours/phone of a specific listing). Do NOT call for general recipes, product advice, coding, casual chat, or everyday questions.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Specific keywords such as dish name, service type, business name, or city (e.g. "mohinga Queens", "TPS lawyer", "Burma Bites").',
              },
              state: {
                type: 'string',
                description: 'Two-letter US state code (NY, CA, TX, IN, MD, OH, etc.) or "ALL".',
              },
              category: {
                type: 'string',
                description:
                  'Optional category id to keep results strictly relevant: food, grocery, legal-immigration, health-dental, tax-accounting, real-estate, monastery-faith, remittance-finance, auto-repair, beauty-wellness, education-youth, community-ngo.',
              },
            },
            required: ['query'],
          },
        },
      ];

      if (catalogGroups.length > 0 || catalogPosts.length > 0) {
        tools.push({
          type: 'function',
          name: 'search_community_forum',
          description:
            'Search HostHub community groups and member forum posts. ONLY call when the user asks about HostHub community groups, forums, or local member discussions.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Keywords to search across group names, descriptions, and posts.',
              },
            },
            required: ['query'],
          },
        });
      }

      if (jsonKnowledge.length > 0) {
        tools.push({
          type: 'function',
          name: 'search_attached_json',
          description:
            'Read and search the user’s attached/uploaded JSON knowledge records. Call whenever the user asks about their JSON data, uploaded file, or custom records.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Keywords to filter records, or "ALL" to inspect the full summary.',
              },
            },
            required: ['query'],
          },
        });
      }

      const historyBlock = history
        .map((turn: { role?: unknown; content?: unknown; text?: unknown }) => {
          const roleLabel = turn?.role === 'assistant' ? 'Assistant' : 'User';
          const text =
            typeof turn?.content === 'string'
              ? turn.content.trim()
              : typeof turn?.text === 'string'
                ? turn.text.trim()
                : '';
          return text ? `${roleLabel}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n\n');

      const promptText = historyBlock
        ? `Previous conversation:\n${historyBlock}\n\nLatest user message:\n${query}`
        : query;

      const executeTool = (name: string, args: Record<string, unknown>) => {
        if (name === 'search_hosthub_directory') {
          const q = typeof args.query === 'string' ? args.query : query;
          const st = typeof args.state === 'string' ? args.state : selectedState;
          const cat = typeof args.category === 'string' ? args.category : undefined;
          const matches = strictDirectorySearch({
            listings: catalogListings,
            query: q,
            state: st,
            category: cat,
            limit: 6,
          });
          return {
            tool: 'Listings' as const,
            matches,
            payload: matches.map((m) => ({
              name_en: m.name_en,
              name_mm: m.name_mm,
              category: m.category,
              city: m.city,
              state: m.state,
              address: m.address,
              phone: m.phone,
              hours: m.hours,
              website: m.website,
              avg_rating: m.avg_rating,
              review_count: m.review_count,
              verified: m.verified,
              tags: m.tags,
              reviews_excerpt: m.reviews_excerpt ?? [],
            })),
          };
        }

        if (name === 'search_community_forum') {
          const q = String(args.query ?? query).toLowerCase().trim();
          const terms = q.split(/\s+/).filter((t) => t.length >= 2);
          const matchedGroupsOut = catalogGroups
            .filter((g: { nameEn?: string; descriptionEn?: string }) => {
              const hay = `${g.nameEn ?? ''} ${g.descriptionEn ?? ''}`.toLowerCase();
              return terms.length === 0 || terms.some((t) => hay.includes(t));
            })
            .slice(0, 4);
          const matchedPostsOut = catalogPosts
            .filter((p: { groupName?: string; excerpt?: string; content?: string; authorName?: string }) => {
              const hay = `${p.groupName ?? ''} ${p.excerpt ?? p.content ?? ''} ${p.authorName ?? ''}`.toLowerCase();
              return terms.length === 0 || terms.some((t) => hay.includes(t));
            })
            .slice(0, 5);
          return {
            tool: 'Groups' as const,
            matches: [] as RagListingContext[],
            payload: { groups: matchedGroupsOut, posts: matchedPostsOut },
          };
        }

        if (name === 'search_attached_json') {
          const q = String(args.query ?? 'ALL').toLowerCase().trim();
          const terms = q === 'all' ? [] : q.split(/\s+/).filter((t) => t.length >= 2);
          const hits = jsonKnowledge.filter((chunk: { title?: string; text?: string; sourceName?: string; tags?: string[] }) => {
            if (terms.length === 0) return true;
            const hay = `${chunk.title ?? ''} ${chunk.text ?? ''} ${chunk.sourceName ?? ''} ${(chunk.tags ?? []).join(' ')}`.toLowerCase();
            return terms.some((t) => hay.includes(t));
          });
          return {
            tool: 'JSON' as const,
            matches: [] as RagListingContext[],
            payload: (hits.length > 0 ? hits : jsonKnowledge).slice(0, 10),
          };
        }

        return { tool: null, matches: [] as RagListingContext[], payload: { error: `Unknown tool: ${name}` } };
      };

      const detectSuggestedRoute = (
        userMsg: string,
      ): 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null => {
        const lower = userMsg.toLowerCase();
        if (/\b(add (a |my )?business|create (a |my )?page|list (a |my )?business)\b|လုပ်ငန်းစာမျက်နှာ/.test(lower)) {
          return 'pages';
        }
        if (/\b(community groups?|hosthub groups?)\b/.test(lower)) return 'groups';
        if (/\b(saved favorites?|saved folder)\b/.test(lower)) return 'saved';
        if (/\b(dark mode|light mode|hosthub settings)\b/.test(lower)) return 'settings';
        if (/\b(my profile|community points)\b/.test(lower)) return 'profile';
        return null;
      };

      const runGenerativeAgent = async (modelId: 'gemini-helium' | 'gemini-3.5-flash-lite') => {
        const interaction1 = await ai!.interactions.create({
          model: modelId,
          store: false,
          system_instruction: systemInstruction,
          input: promptText,
          tools: tools as never,
          ...(modelId === 'gemini-helium'
            ? { generation_config: { thinking_level: 'low' } }
            : {}),
        });

        const functionCalls = (interaction1.steps ?? []).filter(
          (step): step is Extract<typeof step, { type: 'function_call' }> =>
            step.type === 'function_call',
        );

        let finalAnswer = interaction1.output_text?.trim() ?? '';
        const returnedListings: RagListingContext[] = [];
        const sourcesUsed = new Set<string>();

        if (functionCalls.length > 0) {
          const resultSteps = functionCalls.map((call) => {
            const rawArgs =
              call.arguments && typeof call.arguments === 'object'
                ? (call.arguments as Record<string, unknown>)
                : {};
            const exec = executeTool(call.name, rawArgs);
            if (exec.tool) sourcesUsed.add(exec.tool);
            for (const m of exec.matches) {
              if (!returnedListings.some((existing) => existing.slug === m.slug)) {
                returnedListings.push(m);
              }
            }
            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(exec.payload),
            };
          });

          const interaction2 = await ai!.interactions.create({
            model: modelId,
            store: false,
            system_instruction: systemInstruction,
            input: [
              { type: 'user_input' as const, content: [{ type: 'text' as const, text: promptText }] },
              ...(interaction1.steps ?? []),
              ...resultSteps,
            ] as never,
            tools: tools as never,
            ...(modelId === 'gemini-helium'
              ? { generation_config: { thinking_level: 'low' } }
              : {}),
          });
          finalAnswer = interaction2.output_text?.trim() ?? '';
        }

        if (!finalAnswer) {
          throw new Error(`${modelId} returned an empty response.`);
        }

        // Only attach listing cards that the LLM actually mentioned/recommended in its answer
        const answerLower = finalAnswer.toLowerCase();
        const recommendedSlugs = returnedListings
          .filter((item) => {
            const nameEn = item.name_en.toLowerCase();
            const shortName = nameEn.replace(/\s*\(sample\)\s*$/i, '').trim();
            return (
              answerLower.includes(nameEn) ||
              (shortName.length >= 4 && answerLower.includes(shortName)) ||
              (item.name_mm ? finalAnswer.includes(item.name_mm) : false)
            );
          })
          .slice(0, 4)
          .map((item) => item.slug);

        return {
          answer: finalAnswer,
          recommendedSlugs,
          followUpQuestions: [] as string[],
          suggestedRoute: detectSuggestedRoute(query),
          sources: Array.from(sourcesUsed),
          retrievedCount: returnedListings.length,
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
          const timeoutMs = candidateModel === 'gemini-helium' ? 8000 : 20000;
          try {
            const result = await withTimeout(
              runGenerativeAgent(candidateModel),
              timeoutMs,
              candidateModel,
            );
            if (result.answer) {
              res.json(result);
              return;
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn(`[HostHub AI] ${candidateModel} unavailable:`, msg);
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
        contextListings: Array.isArray(req.body?.contextListings) ? req.body.contextListings : [],
        matchedGroups: Array.isArray(req.body?.matchedGroups) ? req.body.matchedGroups : [],
        matchedPosts: Array.isArray(req.body?.matchedPosts) ? req.body.matchedPosts : [],
        matchedJsonChunks: jsonKnowledge,
      });
      res.json({
        ...groundedFallback,
        retrievedCount: groundedFallback.recommendedSlugs.length,
        model: 'HostHub Assistant',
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
