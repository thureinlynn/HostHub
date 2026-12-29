import { useState } from 'react';
import { getCategoryTheme } from '../data/categoryThemes';

interface CategoryIllustrationProps {
  categoryId: string;
  className?: string;
}

function RemittanceScene() {
  return (
    <svg
      viewBox="0 0 400 260"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Flat Material Design illustration of global remittance and finance"
    >
      <rect width="400" height="260" fill="#ECFEFF" />
      <circle cx="330" cy="48" r="56" fill="#CFFAFE" />
      <circle cx="62" cy="222" r="70" fill="#A5F3FC" opacity="0.5" />
      {/* Subtle architectural window shapes */}
      <rect x="34" y="24" width="90" height="120" rx="12" fill="#FFFFFF" opacity="0.8" />
      <rect x="46" y="38" width="66" height="44" rx="6" fill="#CFFAFE" opacity="0.7" />
      <rect x="46" y="92" width="66" height="40" rx="6" fill="#E0F2FE" opacity="0.7" />

      {/* Transfer arc path */}
      <path
        d="M110 132 Q200 50 290 132"
        fill="none"
        stroke="#0891B2"
        strokeWidth="4"
        strokeDasharray="10 8"
        strokeLinecap="round"
      />
      <polygon points="292,135 278,133 288,120" fill="#0891B2" />

      {/* Left smartphone / wallet card */}
      <rect x="64" y="106" width="82" height="120" rx="16" fill="#0E7490" />
      <rect x="72" y="116" width="66" height="90" rx="10" fill="#FFFFFF" />
      <rect x="82" y="130" width="46" height="26" rx="6" fill="#06B6D4" />
      <circle cx="94" cy="143" r="6" fill="#FDE047" />
      <rect x="82" y="166" width="38" height="7" rx="3.5" fill="#CBD5E1" />
      <rect x="82" y="180" width="28" height="7" rx="3.5" fill="#E2E8F0" />

      {/* Center globe badge */}
      <circle cx="200" cy="100" r="34" fill="#FFFFFF" stroke="#0891B2" strokeWidth="4" />
      <ellipse cx="200" cy="100" rx="16" ry="32" fill="none" stroke="#22D3EE" strokeWidth="3" />
      <line x1="168" y1="100" x2="232" y2="100" stroke="#22D3EE" strokeWidth="3" />
      <circle cx="200" cy="100" r="7" fill="#F59E0B" />

      {/* Right home bank / recipient card */}
      <rect x="254" y="106" width="82" height="120" rx="16" fill="#155E75" />
      <rect x="262" y="116" width="66" height="90" rx="10" fill="#FFFFFF" />
      <circle cx="295" cy="146" r="18" fill="#FEF3C7" />
      <circle cx="295" cy="146" r="11" fill="#F59E0B" />
      <rect x="275" y="172" width="40" height="7" rx="3.5" fill="#10B981" />
      <rect x="281" y="185" width="28" height="7" rx="3.5" fill="#CBD5E1" />

      {/* Floating flat coins */}
      <circle cx="174" cy="182" r="16" fill="#F59E0B" />
      <circle cx="174" cy="182" r="10" fill="#FCD34D" />
      <circle cx="222" cy="196" r="20" fill="#048A4B" />
      <circle cx="222" cy="196" r="13" fill="#34D399" />

      {/* Flat leaf accent */}
      <path d="M22 238 Q28 190 66 196 Q58 232 22 238Z" fill="#0D9488" />
      <path d="M378 238 Q366 196 334 202 Q344 234 378 238Z" fill="#14B8A6" />
    </svg>
  );
}

function BeautyWellnessScene() {
  return (
    <svg
      viewBox="0 0 400 260"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Flat Material Design illustration of salon care, botanicals, and wellness"
    >
      <rect width="400" height="260" fill="#FDF2F8" />
      <circle cx="88" cy="64" r="68" fill="#FCE7F3" />
      <circle cx="326" cy="212" r="76" fill="#FBCFE8" opacity="0.45" />

      {/* Arch vanity mirror */}
      <path d="M138 228 V100 A62 62 0 0 1 262 100 V228 Z" fill="#FFFFFF" stroke="#F472B6" strokeWidth="6" />
      <path d="M150 220 V102 A50 50 0 0 1 250 102 V220 Z" fill="#FCE7F3" opacity="0.65" />
      <path d="M172 64 L218 110 L212 122 L166 76 Z" fill="#FFFFFF" opacity="0.8" />

      {/* Lotus flower centerpiece */}
      <g transform="translate(200, 178)">
        <ellipse cx="-30" cy="4" rx="18" ry="30" transform="rotate(-40 -30 4)" fill="#F9A8D4" />
        <ellipse cx="30" cy="4" rx="18" ry="30" transform="rotate(40 30 4)" fill="#F9A8D4" />
        <ellipse cx="-16" cy="-4" rx="16" ry="34" transform="rotate(-18 -16 -4)" fill="#EC4899" />
        <ellipse cx="16" cy="-4" rx="16" ry="34" transform="rotate(18 16 -4)" fill="#EC4899" />
        <ellipse cx="0" cy="-10" rx="15" ry="38" fill="#DB2777" />
        <circle cx="0" cy="6" r="10" fill="#FDE047" />
      </g>

      {/* Thanaka & serum bottles */}
      <rect x="78" y="152" width="44" height="68" rx="12" fill="#F59E0B" />
      <rect x="86" y="138" width="28" height="16" rx="5" fill="#78350F" />
      <rect x="84" y="174" width="32" height="26" rx="6" fill="#FEF3C7" />

      <rect x="280" y="138" width="40" height="82" rx="12" fill="#14B8A6" />
      <rect x="290" y="122" width="20" height="18" rx="4" fill="#FFFFFF" />
      <rect x="286" y="168" width="28" height="28" rx="6" fill="#CCFBF1" />

      {/* Flat botanical leaves */}
      <path d="M24 236 Q40 166 94 176 Q82 224 24 236Z" fill="#10B981" opacity="0.85" />
      <path d="M376 236 Q356 170 306 184 Q320 226 376 236Z" fill="#059669" opacity="0.85" />

      {/* Minimal sparkles */}
      <path d="M110 74 L114 86 L126 90 L114 94 L110 106 L106 94 L94 90 L106 86 Z" fill="#F59E0B" />
      <path d="M294 64 L297 72 L305 75 L297 78 L294 86 L291 78 L283 75 L291 72 Z" fill="#EC4899" />
    </svg>
  );
}

export function CategoryIllustration({ categoryId, className = '' }: CategoryIllustrationProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = getCategoryTheme(categoryId);
  const Icon = theme.icon;

  if (theme.svgScene === 'remittance-finance') {
    return <RemittanceScene />;
  }

  if (theme.svgScene === 'beauty-wellness') {
    return <BeautyWellnessScene />;
  }

  if (theme.image && !imgFailed) {
    return (
      <img
        src={theme.image}
        alt={theme.alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`h-full w-full object-cover ${theme.imagePositionClass ?? 'object-[center_22%]'} ${className}`}
      />
    );
  }

  return (
    <div className={`h-full w-full flex items-center justify-center ${theme.bannerBg}`}>
      <Icon className={`h-10 w-10 ${theme.iconColor} opacity-80`} aria-hidden="true" />
    </div>
  );
}
