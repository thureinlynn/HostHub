export interface CustomSynonymRule {
  id: string;
  trigger: string;
  canonical: string;
  expandedTerms: string[];
  enabled: boolean;
  createdAt: string;
}

export interface RankingWeightsConfig {
  ratingWeight: number;
  reviewCountWeight: number;
  verifiedBonus: number;
  recencyBonus: number;
}

export interface AiTrainingConfig {
  synonyms: CustomSynonymRule[];
  weights: RankingWeightsConfig;
  notes: string;
  updatedAt: string;
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeightsConfig = {
  ratingWeight: 12,
  reviewCountWeight: 6,
  verifiedBonus: 18,
  recencyBonus: 8,
};

export const DEFAULT_AI_TRAINING_CONFIG: AiTrainingConfig = {
  synonyms: [
    {
      id: 'syn-default-1',
      trigger: 'laphet',
      canonical: 'Tea Leaf Salad / Laphet Thoke',
      expandedTerms: ['tea leaf', 'lahpet', 'laphet thoke', 'salad', 'tea house'],
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'syn-default-2',
      trigger: 'green card',
      canonical: 'Immigration & Legal',
      expandedTerms: ['immigration', 'tps', 'asylum', 'legal', 'lawyer', 'attorney'],
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  weights: { ...DEFAULT_RANKING_WEIGHTS },
  notes: 'Baseline bilingual Burmese-English search synonyms and ranking weights.',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
