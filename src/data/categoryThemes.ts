import {
  ArrowLeftRight,
  Calculator,
  GraduationCap,
  Home,
  Landmark,
  Scale,
  ShoppingBasket,
  Sparkles,
  Stethoscope,
  Users,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryId } from '../types/listing';

export interface CategoryTheme {
  id: CategoryId;
  icon: LucideIcon;
  image?: string;
  svgScene?: 'remittance-finance' | 'beauty-wellness';
  alt: string;
  /** Optional Tailwind object-position class for best character framing */
  imagePositionClass?: string;
  /** Subtle themed border & hover shadow on business cards */
  cardSurface: string;
  /** Themed background behind the illustration header */
  bannerBg: string;
  /** Icon color on inactive filter chips and card metadata */
  iconColor: string;
  /** Text accent for category kicker label */
  kickerText: string;
  /** Active filter button background & border */
  activeChip: string;
  /** Hover border & text accent on inactive filter chips */
  inactiveChipHover: string;
  /** Primary action button color on cards & detail pages */
  primaryBtn: string;
  /** Subtle hairline tint inside detail pages */
  detailRing: string;
  /** Decorative gradient overlay over bottom edge of detail banner */
  detailScrim: string;
  /** Detail page heading accent icon badge */
  iconBadge: string;
}

export const CATEGORY_THEMES: Record<CategoryId, CategoryTheme> = {
  food: {
    id: 'food',
    icon: UtensilsCrossed,
    image: '/src/assets/images/flat_human_food_1798412606259.jpg',
    alt: 'Flat illustration of Burmese friends enjoying mohinga and tea leaf salad',
    cardSurface:
      'bg-white dark:bg-slate-900 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-400 dark:hover:border-amber-500/80 hover:shadow-[0_14px_30px_-10px_rgba(217,119,6,0.22)]',
    bannerBg: 'bg-amber-50 dark:bg-amber-950/40',
    iconColor: 'text-amber-600 dark:text-amber-400',
    kickerText: 'text-amber-800 dark:text-amber-300',
    activeChip: 'bg-amber-600 border-amber-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-amber-300 dark:hover:border-amber-700 hover:bg-amber-50/70 dark:hover:bg-amber-950/30',
    primaryBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
    detailRing: 'border-amber-200/80 dark:border-amber-800/60',
    detailScrim: 'from-amber-950/60 via-amber-900/15 to-transparent',
    iconBadge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  },
  grocery: {
    id: 'grocery',
    icon: ShoppingBasket,
    image: '/src/assets/images/flat_human_market_1798412607933.jpg',
    alt: 'Flat illustration of a Burmese grocer and shopper with fresh herbs and spices',
    cardSurface:
      'bg-white dark:bg-slate-900 border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-400 dark:hover:border-emerald-500/80 hover:shadow-[0_14px_30px_-10px_rgba(5,150,105,0.22)]',
    bannerBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    kickerText: 'text-emerald-800 dark:text-emerald-300',
    activeChip: 'bg-emerald-600 border-emerald-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30',
    primaryBtn: 'bg-[#048A4B] hover:bg-[#036E3C] text-white',
    detailRing: 'border-emerald-200/80 dark:border-emerald-800/60',
    detailScrim: 'from-emerald-950/60 via-emerald-900/15 to-transparent',
    iconBadge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  'legal-immigration': {
    id: 'legal-immigration',
    icon: Scale,
    image: '/src/assets/images/cat_legal_immigration_1798566419724.jpg',
    alt: 'Flat Material Design illustration of an immigration attorney assisting a Burmese couple',
    imagePositionClass: 'object-[center_18%]',
    cardSurface:
      'bg-white dark:bg-slate-900 border-indigo-200/80 dark:border-indigo-800/50 hover:border-indigo-400 dark:hover:border-indigo-500/80 hover:shadow-[0_14px_30px_-10px_rgba(79,70,229,0.2)]',
    bannerBg: 'bg-indigo-50 dark:bg-indigo-950/40',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    kickerText: 'text-indigo-800 dark:text-indigo-300',
    activeChip: 'bg-indigo-600 border-indigo-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30',
    primaryBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    detailRing: 'border-indigo-200/80 dark:border-indigo-800/60',
    detailScrim: 'from-indigo-950/60 via-indigo-900/15 to-transparent',
    iconBadge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  'health-dental': {
    id: 'health-dental',
    icon: Stethoscope,
    image: '/src/assets/images/cat_health_dental_1798566420237.jpg',
    alt: 'Flat Material Design illustration of a smiling Burmese doctor and dentist consulting a patient',
    imagePositionClass: 'object-[center_10%]',
    cardSurface:
      'bg-white dark:bg-slate-900 border-teal-200/80 dark:border-teal-800/50 hover:border-teal-400 dark:hover:border-teal-500/80 hover:shadow-[0_14px_30px_-10px_rgba(13,148,136,0.22)]',
    bannerBg: 'bg-teal-50 dark:bg-teal-950/40',
    iconColor: 'text-teal-600 dark:text-teal-400',
    kickerText: 'text-teal-800 dark:text-teal-300',
    activeChip: 'bg-teal-600 border-teal-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-teal-300 dark:hover:border-teal-700 hover:bg-teal-50/70 dark:hover:bg-teal-950/30',
    primaryBtn: 'bg-teal-600 hover:bg-teal-700 text-white',
    detailRing: 'border-teal-200/80 dark:border-teal-800/60',
    detailScrim: 'from-teal-950/60 via-teal-900/15 to-transparent',
    iconBadge: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
  },
  'tax-accounting': {
    id: 'tax-accounting',
    icon: Calculator,
    image: '/src/assets/images/cat_tax_accounting_1798566419791.jpg',
    alt: 'Flat Material Design illustration of a Burmese accountant reviewing tax charts with a client',
    cardSurface:
      'bg-white dark:bg-slate-900 border-green-200/80 dark:border-green-800/50 hover:border-green-500 dark:hover:border-green-500/80 hover:shadow-[0_14px_30px_-10px_rgba(22,163,74,0.2)]',
    bannerBg: 'bg-green-50 dark:bg-green-950/40',
    iconColor: 'text-green-700 dark:text-green-400',
    kickerText: 'text-green-800 dark:text-green-300',
    activeChip: 'bg-green-700 border-green-700 text-white shadow-xs',
    inactiveChipHover: 'hover:border-green-300 dark:hover:border-green-700 hover:bg-green-50/70 dark:hover:bg-green-950/30',
    primaryBtn: 'bg-green-700 hover:bg-green-800 text-white',
    detailRing: 'border-green-200/80 dark:border-green-800/60',
    detailScrim: 'from-green-950/60 via-green-900/15 to-transparent',
    iconBadge: 'bg-green-100 text-green-800 dark:bg-green-950/70 dark:text-green-300',
  },
  'real-estate': {
    id: 'real-estate',
    icon: Home,
    image: '/src/assets/images/cat_real_estate_1798566419722.jpg',
    alt: 'Flat Material Design illustration of a Burmese realtor handing house keys to a family',
    cardSurface:
      'bg-white dark:bg-slate-900 border-sky-200/80 dark:border-sky-800/50 hover:border-sky-400 dark:hover:border-sky-500/80 hover:shadow-[0_14px_30px_-10px_rgba(2,132,199,0.2)]',
    bannerBg: 'bg-sky-50 dark:bg-sky-950/40',
    iconColor: 'text-sky-600 dark:text-sky-400',
    kickerText: 'text-sky-800 dark:text-sky-300',
    activeChip: 'bg-sky-600 border-sky-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-sky-300 dark:hover:border-sky-700 hover:bg-sky-50/70 dark:hover:bg-sky-950/30',
    primaryBtn: 'bg-sky-600 hover:bg-sky-700 text-white',
    detailRing: 'border-sky-200/80 dark:border-sky-800/60',
    detailScrim: 'from-sky-950/60 via-sky-900/15 to-transparent',
    iconBadge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  },
  'monastery-faith': {
    id: 'monastery-faith',
    icon: Landmark,
    image: '/src/assets/images/flat_human_community_1798412606881.jpg',
    alt: 'Flat illustration of Burmese community members at a peaceful golden monastery',
    cardSurface:
      'bg-white dark:bg-slate-900 border-orange-200/80 dark:border-orange-800/50 hover:border-orange-400 dark:hover:border-orange-500/80 hover:shadow-[0_14px_30px_-10px_rgba(234,88,12,0.2)]',
    bannerBg: 'bg-orange-50 dark:bg-orange-950/40',
    iconColor: 'text-orange-600 dark:text-orange-400',
    kickerText: 'text-orange-800 dark:text-orange-300',
    activeChip: 'bg-orange-600 border-orange-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-orange-300 dark:hover:border-orange-700 hover:bg-orange-50/70 dark:hover:bg-orange-950/30',
    primaryBtn: 'bg-orange-600 hover:bg-orange-700 text-white',
    detailRing: 'border-orange-200/80 dark:border-orange-800/60',
    detailScrim: 'from-orange-950/60 via-orange-900/15 to-transparent',
    iconBadge: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
  },
  'remittance-finance': {
    id: 'remittance-finance',
    icon: ArrowLeftRight,
    svgScene: 'remittance-finance',
    alt: 'Flat Material Design illustration of global money transfer and secure finance',
    cardSurface:
      'bg-white dark:bg-slate-900 border-cyan-200/80 dark:border-cyan-800/50 hover:border-cyan-400 dark:hover:border-cyan-500/80 hover:shadow-[0_14px_30px_-10px_rgba(8,145,178,0.2)]',
    bannerBg: 'bg-cyan-50 dark:bg-cyan-950/40',
    iconColor: 'text-cyan-700 dark:text-cyan-400',
    kickerText: 'text-cyan-800 dark:text-cyan-300',
    activeChip: 'bg-cyan-700 border-cyan-700 text-white shadow-xs',
    inactiveChipHover: 'hover:border-cyan-300 dark:hover:border-cyan-700 hover:bg-cyan-50/70 dark:hover:bg-cyan-950/30',
    primaryBtn: 'bg-cyan-700 hover:bg-cyan-800 text-white',
    detailRing: 'border-cyan-200/80 dark:border-cyan-800/60',
    detailScrim: 'from-cyan-950/60 via-cyan-900/15 to-transparent',
    iconBadge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300',
  },
  'auto-repair': {
    id: 'auto-repair',
    icon: Wrench,
    image: '/src/assets/images/cat_auto_repair_1798566418424.jpg',
    alt: 'Flat Material Design illustration of a Burmese auto mechanic servicing a car',
    cardSurface:
      'bg-white dark:bg-slate-900 border-slate-300/90 dark:border-slate-700 hover:border-orange-400 dark:hover:border-orange-500/70 hover:shadow-[0_14px_30px_-10px_rgba(71,85,105,0.22)]',
    bannerBg: 'bg-slate-100 dark:bg-slate-800/70',
    iconColor: 'text-slate-700 dark:text-orange-300',
    kickerText: 'text-slate-800 dark:text-slate-200',
    activeChip: 'bg-slate-800 border-slate-800 text-white dark:bg-orange-600 dark:border-orange-600 shadow-xs',
    inactiveChipHover: 'hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800',
    primaryBtn: 'bg-slate-800 hover:bg-slate-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white',
    detailRing: 'border-slate-300/90 dark:border-slate-700',
    detailScrim: 'from-slate-950/65 via-slate-900/15 to-transparent',
    iconBadge: 'bg-slate-200/80 text-slate-800 dark:bg-slate-800 dark:text-orange-300',
  },
  'beauty-wellness': {
    id: 'beauty-wellness',
    icon: Sparkles,
    svgScene: 'beauty-wellness',
    alt: 'Flat Material Design illustration of wellness botanicals, lotus, and salon care',
    cardSurface:
      'bg-white dark:bg-slate-900 border-pink-200/80 dark:border-pink-800/50 hover:border-pink-400 dark:hover:border-pink-500/80 hover:shadow-[0_14px_30px_-10px_rgba(219,39,119,0.18)]',
    bannerBg: 'bg-pink-50 dark:bg-pink-950/40',
    iconColor: 'text-pink-600 dark:text-pink-400',
    kickerText: 'text-pink-800 dark:text-pink-300',
    activeChip: 'bg-pink-600 border-pink-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-pink-300 dark:hover:border-pink-700 hover:bg-pink-50/70 dark:hover:bg-pink-950/30',
    primaryBtn: 'bg-pink-600 hover:bg-pink-700 text-white',
    detailRing: 'border-pink-200/80 dark:border-pink-800/60',
    detailScrim: 'from-pink-950/60 via-pink-900/15 to-transparent',
    iconBadge: 'bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-300',
  },
  'education-youth': {
    id: 'education-youth',
    icon: GraduationCap,
    image: '/src/assets/images/cat_education_youth_1798566421376.jpg',
    alt: 'Flat Material Design illustration of a Burmese teacher reading with students',
    cardSurface:
      'bg-white dark:bg-slate-900 border-violet-200/80 dark:border-violet-800/50 hover:border-violet-400 dark:hover:border-violet-500/80 hover:shadow-[0_14px_30px_-10px_rgba(124,58,237,0.2)]',
    bannerBg: 'bg-violet-50 dark:bg-violet-950/40',
    iconColor: 'text-violet-600 dark:text-violet-400',
    kickerText: 'text-violet-800 dark:text-violet-300',
    activeChip: 'bg-violet-600 border-violet-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-violet-300 dark:hover:border-violet-700 hover:bg-violet-50/70 dark:hover:bg-violet-950/30',
    primaryBtn: 'bg-violet-600 hover:bg-violet-700 text-white',
    detailRing: 'border-violet-200/80 dark:border-violet-800/60',
    detailScrim: 'from-violet-950/60 via-violet-900/15 to-transparent',
    iconBadge: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
  },
  'community-ngo': {
    id: 'community-ngo',
    icon: Users,
    image: '/src/assets/images/flat_human_hubs_1798412608646.jpg',
    alt: 'Flat illustration of Burmese neighbors connecting across local community hubs',
    imagePositionClass: 'object-[center_12%]',
    cardSurface:
      'bg-white dark:bg-slate-900 border-rose-200/80 dark:border-rose-800/50 hover:border-rose-400 dark:hover:border-rose-500/80 hover:shadow-[0_14px_30px_-10px_rgba(225,29,72,0.18)]',
    bannerBg: 'bg-rose-50 dark:bg-rose-950/40',
    iconColor: 'text-rose-600 dark:text-rose-400',
    kickerText: 'text-rose-800 dark:text-rose-300',
    activeChip: 'bg-rose-600 border-rose-600 text-white shadow-xs',
    inactiveChipHover: 'hover:border-rose-300 dark:hover:border-rose-700 hover:bg-rose-50/70 dark:hover:bg-rose-950/30',
    primaryBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
    detailRing: 'border-rose-200/80 dark:border-rose-800/60',
    detailScrim: 'from-rose-950/60 via-rose-900/15 to-transparent',
    iconBadge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

export function getCategoryTheme(id: string): CategoryTheme {
  return CATEGORY_THEMES[id as CategoryId] ?? CATEGORY_THEMES['community-ngo'];
}
