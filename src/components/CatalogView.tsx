import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Star, Trash2, X } from 'lucide-react';
import type { FoodCatalogItem, FoodCategory, MealEntry, MealType } from '../types';
import { MEAL_TYPE_LABELS, MEAL_TYPE_ORDER, UZBEK_FOOD_CATALOG } from '../data/foods';
import { getCurrentTimeHHMM } from '../utils/nutrition';
import { FoodImage } from './FoodImage';

interface CatalogViewProps {
  selectedDate: string;
  initialMealType: MealType;
  customFoods: FoodCatalogItem[];
  favoriteFoodIds: string[];
  onAddMeal: (entry: MealEntry) => void;
  onAddCustomFood: (item: FoodCatalogItem) => void;
  onDeleteCustomFood: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

type CatalogFilter = FoodCategory | 'sevimli';

const CATEGORIES: { id: CatalogFilter; label: string }[] = [
  { id: 'barchasi', label: 'Barchasi' },
  { id: 'sevimli', label: 'Sevimlilar' },
  { id: 'milliy', label: 'Milliy' },
  { id: 'nonushta', label: 'Nonushta' },
  { id: 'protein', label: 'Oqsilga boy' },
  { id: 'yengil', label: 'Yengil' },
];

export function CatalogView({
  selectedDate,
  initialMealType,
  customFoods,
  favoriteFoodIds,
  onAddMeal,
  onAddCustomFood,
  onDeleteCustomFood,
  onToggleFavorite,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CatalogFilter>('barchasi');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [servings, setServings] = useState<number>(1);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [name, setName] = useState('');
  const [portionLabel, setPortionLabel] = useState('1 porsiya');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [customCategory, setCustomCategory] = useState<Exclude<FoodCategory, 'barchasi'>>('milliy');
  const [formError, setFormError] = useState<string | null>(null);

  const favoriteSet = useMemo(() => new Set(favoriteFoodIds), [favoriteFoodIds]);
  const allFoods = useMemo(() => [...customFoods, ...UZBEK_FOOD_CATALOG], [customFoods]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFoods.filter((item) => {
      if (category === 'sevimli' && !favoriteSet.has(item.id)) return false;
      if (category !== 'barchasi' && category !== 'sevimli' && item.category !== category) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.portionLabel.toLowerCase().includes(q);
    });
  }, [allFoods, category, favoriteSet, query]);

  function handleQuickAdd(item: FoodCatalogItem) {
    onAddMeal({
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      time: getCurrentTimeHHMM(),
      mealType,
      name: item.name,
      portionLabel: item.portionLabel,
      servings,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
      imageUrl: item.imageUrl,
      source: 'katalog',
    });
  }

  function handleCreateCustom(e: FormEvent) {
    e.preventDefault();
    const kcal = Math.round(Number(calories));
    if (!name.trim()) {
      setFormError('Taom nomini kiriting.');
      return;
    }
    if (!Number.isFinite(kcal) || kcal <= 0) {
      setFormError('Kaloriya miqdorini to‘g‘ri kiriting.');
      return;
    }

    onAddCustomFood({
      id: `custom-${Date.now()}`,
      name: name.trim(),
      category: customCategory,
      portionLabel: portionLabel.trim() || '1 porsiya',
      weightGrams: 200,
      calories: kcal,
      protein: Math.max(0, Number(protein) || 0),
      carbs: Math.max(0, Number(carbs) || 0),
      fat: Math.max(0, Number(fat) || 0),
      fiber: 0,
      isCustom: true,
    });

    setName('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setFormError(null);
    setShowCustomForm(false);
  }

  const inputCls =
    'w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tezkor qo‘shish · Oflayn ishlaydi · {allFoods.length} ta taom
          </p>
          <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Taomlar bazasi
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-sm font-semibold flex items-center gap-2 w-fit whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {showCustomForm ? <X size={16} /> : <Plus size={16} />}
          {showCustomForm ? 'Yopish' : 'Yangi taom yaratish'}
        </button>
      </div>

      {showCustomForm && (
        <form
          onSubmit={handleCreateCustom}
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4 animate-settle"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">O‘z taomingizni qo‘shish</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="cf-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Taom nomi
              </label>
              <input
                id="cf-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Uy sharoitidagi sho‘rva"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="cf-portion" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Porsiya
              </label>
              <input
                id="cf-portion"
                type="text"
                value={portionLabel}
                onChange={(e) => setPortionLabel(e.target.value)}
                placeholder="1 kosa (300 g)"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label htmlFor="cf-kcal" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kaloriya (kkal)
              </label>
              <input
                id="cf-kcal"
                type="number"
                min={1}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="350"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="cf-p" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Oqsil (g)
              </label>
              <input
                id="cf-p"
                type="number"
                min={0}
                step="0.1"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="20"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="cf-c" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Uglevod (g)
              </label>
              <input
                id="cf-c"
                type="number"
                min={0}
                step="0.1"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="40"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="cf-f" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yog‘ (g)
              </label>
              <input
                id="cf-f"
                type="number"
                min={0}
                step="0.1"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="12"
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="cf-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Turkum
              </label>
              <select
                id="cf-cat"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as Exclude<FoodCategory, 'barchasi'>)}
                className={inputCls}
              >
                <option value="milliy">Milliy</option>
                <option value="nonushta">Nonushta</option>
                <option value="protein">Oqsilga boy</option>
                <option value="yengil">Yengil</option>
              </select>
            </div>
          </div>

          {formError && <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>}

          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Bazaga saqlash
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Taom qidirish (masalan: palov, somsa, tvorog)..."
              className={`${inputCls} pl-10 pr-4`}
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto no-scrollbar">
            {MEAL_TYPE_ORDER.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  mealType === t
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {MEAL_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  category === cat.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-0.5">Porsiya:</span>
            {[0.5, 1, 1.5, 2].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setServings(mult)}
                className={`min-h-[32px] min-w-[38px] px-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors ${
                  servings === mult
                    ? 'bg-slate-900 dark:bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {mult}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredFoods.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Bu qidiruv bo‘yicha taom topilmadi
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Yuqoridagi «Yangi taom yaratish» tugmasi bilan o‘z taomingizni qo‘shishingiz mumkin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredFoods.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center gap-3.5"
            >
              <FoodImage src={item.imageUrl} alt={item.name} className="w-16 h-16 rounded-xl" iconSize={20} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{item.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {item.portionLabel}
                  {item.isCustom ? ' · Shaxsiy' : ''}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-1">
                  <strong className="text-slate-900 dark:text-slate-100">
                    {Math.round(item.calories * servings)} kkal
                  </strong>
                  <span className="text-slate-400 dark:text-slate-500"> · </span>
                  O:{(item.protein * servings).toFixed(0)} U:{(item.carbs * servings).toFixed(0)} Y:{(item.fat * servings).toFixed(0)}
                  {servings !== 1 ? ` (${servings}×)` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item.id)}
                  aria-label={favoriteSet.has(item.id) ? `${item.name} sevimlilardan olish` : `${item.name} sevimlilarga qo‘shish`}
                  className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                    favoriteSet.has(item.id)
                      ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Star size={16} fill={favoriteSet.has(item.id) ? 'currentColor' : 'none'} />
                </button>
                {item.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomFood(item.id)}
                    aria-label={`${item.name} o‘chirish`}
                    className="min-w-[36px] min-h-[36px] rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleQuickAdd(item)}
                  aria-label={`${item.name} qo‘shish`}
                  className="min-h-[40px] px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-700 dark:hover:bg-teal-600 text-teal-800 dark:text-teal-300 hover:text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Plus size={15} />
                  Qo‘shish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
