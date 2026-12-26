import { useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { MealEntry, MealType } from '../types';
import { MEAL_TYPE_LABELS, MEAL_TYPE_ORDER } from '../data/foods';

interface EditMealModalProps {
  meal: MealEntry | null;
  onClose: () => void;
  onSave: (updated: MealEntry) => void;
}

export function EditMealModal({ meal, onClose, onSave }: EditMealModalProps) {
  const [name, setName] = useState(meal?.name ?? '');
  const [mealType, setMealType] = useState<MealType>(meal?.mealType ?? 'tushlik');
  const [portionLabel, setPortionLabel] = useState(meal?.portionLabel ?? '1 porsiya');
  const [servings, setServings] = useState(String(meal?.servings ?? 1));
  const [calories, setCalories] = useState(String(meal?.calories ?? 0));
  const [protein, setProtein] = useState(String(meal?.protein ?? 0));
  const [carbs, setCarbs] = useState(String(meal?.carbs ?? 0));
  const [fat, setFat] = useState(String(meal?.fat ?? 0));

  if (!meal) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!meal) return;
    const kcal = Math.max(0, Math.round(Number(calories) || 0));
    const srv = Math.max(0.25, Math.min(15, Number(servings) || 1));
    onSave({
      ...meal,
      name: name.trim() || meal.name,
      mealType,
      portionLabel: portionLabel.trim() || meal.portionLabel,
      servings: srv,
      calories: kcal,
      protein: Math.max(0, Math.round((Number(protein) || 0) * 10) / 10),
      carbs: Math.max(0, Math.round((Number(carbs) || 0) * 10) / 10),
      fat: Math.max(0, Math.round((Number(fat) || 0) * 10) / 10),
    });
    onClose();
  }

  const inputCls =
    'w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-meal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 animate-settle"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="edit-meal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Taomni tahrirlash
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="w-9 h-9 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="em-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Taom nomi
            </label>
            <input
              id="em-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="em-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Mahal
              </label>
              <select
                id="em-type"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className={inputCls}
              >
                {MEAL_TYPE_ORDER.map((t) => (
                  <option key={t} value={t}>
                    {MEAL_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="em-serv" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Porsiya soni
              </label>
              <input
                id="em-serv"
                type="number"
                step="0.25"
                min="0.25"
                max="15"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="em-portion" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Porsiya izohi
            </label>
            <input
              id="em-portion"
              type="text"
              value={portionLabel}
              onChange={(e) => setPortionLabel(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="em-kcal" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kkal
              </label>
              <input
                id="em-kcal"
                type="number"
                min="0"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="em-p" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Oqsil (g)
              </label>
              <input
                id="em-p"
                type="number"
                min="0"
                step="0.1"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="em-c" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Uglevod
              </label>
              <input
                id="em-c"
                type="number"
                min="0"
                step="0.1"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="em-f" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yog‘ (g)
              </label>
              <input
                id="em-f"
                type="number"
                min="0"
                step="0.1"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Check size={16} />
            Saqlash
          </button>
        </div>
      </form>
    </div>
  );
}
