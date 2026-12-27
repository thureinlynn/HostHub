import type { CategoryId, CategoryMeta } from '../types/listing';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'food',
    name_en: 'Food & Restaurants',
    name_mm: 'အစားအသောက်',
    short_en: 'Food',
    keywords: ['mohinga', 'tea leaf salad', 'laphet', 'shan noodles', 'restaurant', 'cafe', 'burmese food', 'bakery', 'catering'],
  },
  {
    id: 'grocery',
    name_en: 'Groceries & Markets',
    name_mm: 'ကုန်စုံဆိုင်',
    short_en: 'Groceries',
    keywords: ['market', 'asian grocery', 'burmese market', 'ngapi', 'tea leaf', 'spices', 'frozen', 'halal', 'produce'],
  },
  {
    id: 'legal-immigration',
    name_en: 'Legal & Immigration',
    name_mm: 'ရှေ့နေ / ဥပဒေ',
    short_en: 'Legal',
    keywords: ['attorney', 'lawyer', 'asylum', 'tps', 'green card', 'visa', 'citizenship', 'immigration', 'notary'],
  },
  {
    id: 'health-dental',
    name_en: 'Health, Dental & Vision',
    name_mm: 'ကျန်းမာရေး',
    short_en: 'Health',
    keywords: ['doctor', 'clinic', 'dentist', 'dental', 'optometry', 'vision', 'pharmacy', 'medical', 'interpreter'],
  },
  {
    id: 'tax-accounting',
    name_en: 'Tax & Accounting',
    name_mm: 'အခွန် / စာရင်းကိုင်',
    short_en: 'Tax',
    keywords: ['cpa', 'taxes', 'bookkeeping', 'irs', 'itin', 'payroll', 'small business', 'accounting'],
  },
  {
    id: 'real-estate',
    name_en: 'Real Estate & Housing',
    name_mm: 'အိမ်ခြံမြေ',
    short_en: 'Housing',
    keywords: ['realtor', 'broker', 'apartment', 'rent', 'mortgage', 'home', 'housing', 'lease'],
  },
  {
    id: 'monastery-faith',
    name_en: 'Monasteries & Faith',
    name_mm: 'ဘုန်းကြီးကျောင်း / ဘာသာရေး',
    short_en: 'Faith',
    keywords: ['monastery', 'temple', 'pagoda', 'church', 'mosque', 'meditation', 'dhamma', 'kyaung', 'fellowship'],
  },
  {
    id: 'remittance-finance',
    name_en: 'Remittance & Finance',
    name_mm: 'ငွေလွှဲ / ဘဏ္ဍာရေး',
    short_en: 'Finance',
    keywords: ['money transfer', 'remittance', 'credit union', 'insurance', 'banking', 'myanmar transfer', 'wire'],
  },
  {
    id: 'auto-repair',
    name_en: 'Auto & Mechanic',
    name_mm: 'ကားပြင် / ယာဉ်',
    short_en: 'Auto',
    keywords: ['mechanic', 'auto body', 'car repair', 'oil change', 'inspection', 'tire', 'driving school'],
  },
  {
    id: 'beauty-wellness',
    name_en: 'Beauty & Wellness',
    name_mm: 'အလှပြင်',
    short_en: 'Beauty',
    keywords: ['hair salon', 'barber', 'nail', 'spa', 'massage', 'skincare', 'thanaka', 'makeup'],
  },
  {
    id: 'education-youth',
    name_en: 'Education & Youth',
    name_mm: 'ပညာရေး',
    short_en: 'Education',
    keywords: ['esl', 'burmese school', 'tutoring', 'college prep', 'youth', 'language class', 'daycare'],
  },
  {
    id: 'community-ngo',
    name_en: 'Community & Nonprofits',
    name_mm: 'အသင်းအဖွဲ့',
    short_en: 'Community',
    keywords: ['nonprofit', 'ngo', 'refugee', 'resettlement', 'association', 'cultural', 'mutual aid', 'translation'],
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>,
);

export function getCategoryMeta(id: string): CategoryMeta | undefined {
  return CATEGORY_MAP[id as CategoryId];
}
