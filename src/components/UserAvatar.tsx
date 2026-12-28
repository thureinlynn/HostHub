import { useEffect, useState } from 'react';

interface UserAvatarProps {
  name: string;
  photoURL?: string | null;
  sizeClass?: string;
}

export function UserAvatar({ name, photoURL, sizeClass = 'h-8 w-8' }: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photoURL]);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HH';

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={`${name} profile`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover bg-emerald-100 dark:bg-emerald-900/50 border border-white/80 dark:border-emerald-500/40 shrink-0`}
      />
    );
  }

  return (
    <span
      aria-label={`${name} avatar`}
      className={`${sizeClass} rounded-full inline-flex items-center justify-center bg-gradient-to-br from-[#048A4B] to-[#F5A623] text-white text-xs font-bold shrink-0 border border-white/80 dark:border-slate-700`}
    >
      {initials}
    </span>
  );
}
