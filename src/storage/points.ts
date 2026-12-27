import type { PointActionType, PointEvent, UserPointsSummary } from '../types/community';

export const POINT_VALUES: Record<PointActionType, number> = {
  review: 10,
  suggest_edit: 15,
  helpful_vote: 2,
};

interface LevelTier {
  level: number;
  minPoints: number;
  title_en: string;
  title_mm: string;
  nextPoints: number;
}

const LEVEL_TIERS: LevelTier[] = [
  { level: 1, minPoints: 0, title_en: 'Contributor', title_mm: 'ပါဝင်ကူညီသူ', nextPoints: 30 },
  { level: 2, minPoints: 30, title_en: 'Explorer', title_mm: 'ဒေသရှာဖွေသူ', nextPoints: 80 },
  { level: 3, minPoints: 80, title_en: 'Local Guide', title_mm: 'ဒေသလမ်းညွှန်', nextPoints: 180 },
  { level: 4, minPoints: 180, title_en: 'Ambassador', title_mm: 'အသိုင်းအဝိုင်းသံတမန်', nextPoints: 500 },
];

export function computeUserPointsSummary(events: PointEvent[]): UserPointsSummary {
  const totalPoints = events.reduce((sum, e) => sum + e.points, 0);

  let current = LEVEL_TIERS[0];
  for (const tier of LEVEL_TIERS) {
    if (totalPoints >= tier.minPoints) {
      current = tier;
    }
  }

  return {
    totalPoints,
    levelNumber: current.level,
    levelTitle_en: current.title_en,
    levelTitle_mm: current.title_mm,
    nextLevelPoints: current.nextPoints,
    events,
  };
}
