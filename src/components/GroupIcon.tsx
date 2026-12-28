import {
  Briefcase,
  Compass,
  GraduationCap,
  Heart,
  Home,
  Scale,
  ShoppingBag,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import type { GroupAccentColor, GroupIconId } from '../types/groups';

const ICON_MAP = {
  users: Users,
  utensils: Utensils,
  briefcase: Briefcase,
  scale: Scale,
  heart: Heart,
  shopping: ShoppingBag,
  compass: Compass,
  graduation: GraduationCap,
  home: Home,
  sparkles: Sparkles,
};

export const GROUP_COLOR_CLASSES: Record<
  GroupAccentColor,
  { badge: string; banner: string; dot: string }
> = {
  emerald: {
    badge: 'bg-emerald-50 text-[#048A4B] border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
    banner: 'from-[#048A4B] to-[#065F46]',
    dot: 'bg-[#048A4B]',
  },
  amber: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
    banner: 'from-amber-600 to-orange-700',
    dot: 'bg-amber-500',
  },
  blue: {
    badge: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70',
    banner: 'from-blue-600 to-indigo-700',
    dot: 'bg-blue-500',
  },
  rose: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
    banner: 'from-rose-600 to-pink-700',
    dot: 'bg-rose-500',
  },
  violet: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
    banner: 'from-violet-600 to-purple-700',
    dot: 'bg-violet-500',
  },
  teal: {
    badge: 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/70',
    banner: 'from-teal-600 to-cyan-700',
    dot: 'bg-teal-500',
  },
};

export function GroupIcon({
  icon,
  className = 'h-4 w-4',
}: {
  icon: GroupIconId;
  className?: string;
}) {
  const Icon = ICON_MAP[icon] ?? Users;
  return <Icon className={className} aria-hidden="true" />;
}
