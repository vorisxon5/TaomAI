import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface FoodImageProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export function FoodImage({ src, alt, className = 'w-12 h-12 rounded-xl', iconSize = 18 }: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-teal-50 via-slate-50 to-amber-50/70 dark:from-teal-950/60 dark:via-slate-800 dark:to-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0`}
        aria-label={alt}
      >
        <UtensilsCrossed size={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover bg-slate-100 dark:bg-slate-800 shrink-0`}
    />
  );
}
