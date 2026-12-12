import { useState } from 'react';
import { Coffee, Flame, Pizza, Sandwich, UtensilsCrossed } from 'lucide-react';
import type { MenuCategory } from '../types/pos';

interface DishImageProps {
  src?: string;
  alt: string;
  category: MenuCategory;
  className?: string;
}

const CATEGORY_SURFACES: Record<
  MenuCategory,
  { bg: string; accent: string; Icon: typeof UtensilsCrossed }
> = {
  Karahi: {
    bg: 'from-amber-50 via-orange-50 to-stone-100',
    accent: 'text-amber-700',
    Icon: Flame,
  },
  Biryani: {
    bg: 'from-yellow-50 via-amber-50 to-stone-100',
    accent: 'text-amber-800',
    Icon: UtensilsCrossed,
  },
  BBQ: {
    bg: 'from-stone-100 via-orange-50 to-stone-200',
    accent: 'text-orange-700',
    Icon: Flame,
  },
  Burgers: {
    bg: 'from-amber-50 via-stone-100 to-amber-100',
    accent: 'text-amber-700',
    Icon: Sandwich,
  },
  Pizza: {
    bg: 'from-red-50 via-orange-50 to-stone-100',
    accent: 'text-red-700',
    Icon: Pizza,
  },
  Drinks: {
    bg: 'from-emerald-50 via-teal-50 to-stone-100',
    accent: 'text-teal-700',
    Icon: Coffee,
  },
  Sides: {
    bg: 'from-slate-100 via-stone-100 to-slate-200',
    accent: 'text-slate-700',
    Icon: UtensilsCrossed,
  },
};

export function DishImage({ src, alt, category, className = '' }: DishImageProps) {
  const [failed, setFailed] = useState(false);
  const meta = CATEGORY_SURFACES[category] ?? CATEGORY_SURFACES.Sides;
  const Icon = meta.Icon;

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${meta.bg} px-4 text-center ${className}`}
      >
        <div className={`mb-1.5 rounded-lg bg-white/80 p-2.5 shadow-xs ${meta.accent}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="line-clamp-1 text-xs font-medium text-slate-600">
          {category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
