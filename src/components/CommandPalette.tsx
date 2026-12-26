import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Compass,
  Droplets,
  Home,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { AppTab, FoodCatalogItem, MealEntry, MealType, ThemeMode } from '../types';
import { MEAL_TYPE_LABELS, UZBEK_FOOD_CATALOG } from '../data/foods';
import { getCurrentTimeHHMM } from '../utils/nutrition';

interface CommandPaletteProps {
  isOpen: boolean;
  selectedDate: string;
  targetMealType: MealType;
  theme: ThemeMode;
  customFoods: FoodCatalogItem[];
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onAddMeal: (entry: MealEntry) => void;
  onAdjustWater: (date: string, deltaMl: number) => void;
  onToggleTheme: () => void;
}

export function CommandPalette({
  isOpen,
  selectedDate,
  targetMealType,
  theme,
  customFoods,
  onClose,
  onNavigate,
  onAddMeal,
  onAdjustWater,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  const allFoods = useMemo(() => [...customFoods, ...UZBEK_FOOD_CATALOG], [customFoods]);

  const matchingFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allFoods.slice(0, 5);
    return allFoods
      .filter((f) => f.name.toLowerCase().includes(q) || f.portionLabel.toLowerCase().includes(q))
      .slice(0, 8);
  }, [allFoods, query]);

  if (!isOpen) return null;

  const navActions: { id: AppTab; label: string; shortcut: string; icon: typeof Home }[] = [
    { id: 'bugun', label: 'Bugun (Kundalik)', shortcut: '1', icon: Home },
    { id: 'skaner', label: 'Taom skaneri (Rasm / Matn)', shortcut: '2', icon: Camera },
    { id: 'qollanma', label: 'AI qo‘llanma va reja', shortcut: '3', icon: Compass },
    { id: 'taomlar', label: 'Taomlar bazasi', shortcut: '4', icon: BookOpen },
    { id: 'profil', label: 'Profil va sozlamalar', shortcut: '5', icon: User },
  ];

  const q = query.trim().toLowerCase();
  const filteredNav = q
    ? navActions.filter((a) => a.label.toLowerCase().includes(q))
    : navActions;

  function quickAdd(item: FoodCatalogItem) {
    onAddMeal({
      id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      time: getCurrentTimeHHMM(),
      mealType: targetMealType,
      name: item.name,
      portionLabel: item.portionLabel,
      servings: 1,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
      imageUrl: item.imageUrl,
      source: 'katalog',
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tezkor qidiruv va buyruqlar"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-settle">
        <div className="flex items-center gap-3 px-4 border-b border-slate-100 dark:border-slate-800">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Taom qidiring yoki bo‘limga o‘ting..."
            className="flex-1 h-14 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {matchingFoods.length > 0 && (
            <div>
              <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                Tez qo‘shish ({MEAL_TYPE_LABELS[targetMealType]})
              </p>
              <div className="space-y-0.5">
                {matchingFoods.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => quickAdd(item)}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {item.portionLabel} · {item.calories} kkal
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1 shrink-0">
                      <Plus size={14} />
                      Qo‘shish
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Tezkor amallar
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  onAdjustWater(selectedDate, 250);
                  onClose();
                }}
                className="px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <Droplets size={16} className="text-cyan-600 dark:text-cyan-400" />
                <span>+250 ml suv qo‘shish</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleTheme();
                  onClose();
                }}
                className="px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun size={16} className="text-amber-500" />
                ) : (
                  <Moon size={16} className="text-slate-500" />
                )}
                <span>{theme === 'dark' ? 'Yorug‘ temaga o‘tish' : 'Qorong‘i temaga o‘tish'}</span>
              </button>
            </div>
          </div>

          {filteredNav.length > 0 && (
            <div>
              <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                Bo‘limlar
              </p>
              <div className="space-y-0.5">
                {filteredNav.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => {
                        onNavigate(action.id);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                        <Icon size={16} className="text-slate-500 dark:text-slate-400" />
                        {action.label}
                      </span>
                      <kbd className="hidden sm:inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {action.shortcut}
                      </kbd>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Kompyuterda tez boshqaruv: 1–5 bo‘limlar</span>
          <span>Esc — yopish · Ctrl+K — qidiruv</span>
        </div>
      </div>
    </div>
  );
}
