import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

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

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HostHub server listening on http://localhost:${PORT}`);
  });
}

startServer();
