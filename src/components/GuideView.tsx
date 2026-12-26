import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Plus,
  Printer,
  ShoppingBasket,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { AiGuideMeal, AiMealGuide, MealEntry, MealType, ShoppingItem, UserProfile } from '../types';
import { calculateBMI, getCurrentTimeHHMM, getHealthyWeightRange, getOffsetDateISO } from '../utils/nutrition';
import { buildOfflineMealGuide } from '../utils/offlineGuide';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface GuideViewProps {
  selectedDate: string;
  profile: UserProfile;
  savedGuide?: AiMealGuide | null;
  shoppingList: ShoppingItem[];
  onSaveGuide: (guide: AiMealGuide) => void;
  onLogMeal: (entry: MealEntry) => void;
  onApplyTargets: (targets: {
    weightKg: number;
    targetWeightKg: number;
    dailyCalories: number;
    dailyProtein: number;
    dailyCarbs: number;
    dailyFat: number;
    goal: UserProfile['goal'];
  }) => void;
  onAddShoppingItems: (names: string[]) => void;
  onToggleShoppingItem: (id: string) => void;
  onRemoveShoppingItem: (id: string) => void;
  onClearCheckedShopping: () => void;
}

const PRESETS = [
  { label: '76 kg → 72 kg (Ozish)', current: 76, target: 72 },
  { label: '40 kg → 45 kg (Semirish)', current: 40, target: 45 },
  { label: '85 kg → 75 kg (Ozish)', current: 85, target: 75 },
  { label: '55 kg → 62 kg (Vazn yig‘ish)', current: 55, target: 62 },
];

function mapGuideMealType(label: string): MealType {
  const lower = label.toLowerCase();
  if (lower.includes('nonushta')) return 'nonushta';
  if (lower.includes('tushlik')) return 'tushlik';
  if (lower.includes('kechki')) return 'kechki';
  return 'tamaddi';
}

export function GuideView({
  selectedDate,
  profile,
  savedGuide,
  shoppingList,
  onSaveGuide,
  onLogMeal,
  onApplyTargets,
  onAddShoppingItems,
  onToggleShoppingItem,
  onRemoveShoppingItem,
  onClearCheckedShopping,
}: GuideViewProps) {
  const isOnline = useOnlineStatus();
  const [currentWeight, setCurrentWeight] = useState(String(profile.weightKg));
  const [targetWeight, setTargetWeight] = useState(String(profile.targetWeightKg));
  const [preference, setPreference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);
  const [newShopItem, setNewShopItem] = useState('');

  const curNum = Number(currentWeight) || 0;
  const tarNum = Number(targetWeight) || 0;
  const diff = Math.round((tarNum - curNum) * 10) / 10;
  const hasValidWeights =
    Number.isFinite(curNum) &&
    Number.isFinite(tarNum) &&
    curNum >= 30 &&
    curNum <= 250 &&
    tarNum >= 30 &&
    tarNum <= 250;

  // Instant daily plan shown immediately whenever the user types valid weights
  const liveGuide = useMemo(() => {
    if (!hasValidWeights) return null;
    return buildOfflineMealGuide({
      currentWeightKg: curNum,
      targetWeightKg: tarNum,
      profile,
      preference: preference.trim(),
    });
  }, [hasValidWeights, curNum, tarNum, profile, preference]);

  // Prefer saved AI guide only if it matches the currently typed weights
  const savedMatchesWeights =
    savedGuide &&
    hasValidWeights &&
    Math.abs(savedGuide.currentWeightKg - curNum) < 0.2 &&
    Math.abs(savedGuide.targetWeightKg - tarNum) < 0.2;

  const activeGuide: AiMealGuide | null = savedMatchesWeights
    ? savedGuide
    : liveGuide ?? savedGuide ?? null;

  const bmiInfo = curNum >= 30 ? calculateBMI(curNum, profile.heightCm) : null;
  const healthyRange = getHealthyWeightRange(profile.heightCm);
  const checkedCount = shoppingList.filter((i) => i.checked).length;

  function handleQuickLogGuideMeal(meal: AiGuideMeal) {
    const kcal = Math.max(50, Math.round(meal.calories || 300));
    const protein = Math.round((kcal * 0.25) / 4);
    const fat = Math.round((kcal * 0.27) / 9);
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    onLogMeal({
      id: `guide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      time: getCurrentTimeHHMM(),
      mealType: mapGuideMealType(meal.mealType),
      name: meal.title,
      portionLabel: meal.portion || '1 porsiya',
      servings: 1,
      calories: kcal,
      protein,
      carbs,
      fat,
      source: 'katalog',
    });
  }

  const directionLabel =
    curNum > 0 && tarNum > 0
      ? diff < -0.2
        ? `Ozish · ${Math.abs(diff)} kg kamaytirish`
        : diff > 0.2
          ? `Vazn yig‘ish · +${diff} kg qo‘shish`
          : 'Vaznni saqlash'
      : 'Vaznlarni kiriting';

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(curNum) || !Number.isFinite(tarNum) || curNum < 30 || curNum > 250 || tarNum < 30 || tarNum > 250) {
      setError('Iltimos, hozirgi va maqsad vaznni 30–250 kg oralig‘ida kiriting.');
      return;
    }

    setError(null);
    setApplied(false);

    // Offline immediate fallback — works 100% without internet
    if (!isOnline) {
      onSaveGuide(
        buildOfflineMealGuide({
          currentWeightKg: curNum,
          targetWeightKg: tarNum,
          profile,
          preference: preference.trim(),
        })
      );
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/ai-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentWeightKg: curNum,
          targetWeightKg: tarNum,
          heightCm: profile.heightCm,
          age: profile.age,
          gender: profile.gender,
          preference: preference.trim(),
        }),
      });
      const data = (await response.json()) as Omit<AiMealGuide, 'currentWeightKg' | 'targetWeightKg' | 'createdAt'> & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Qo‘llanma tuzishda xatolik yuz berdi.');
      }

      onSaveGuide({
        ...data,
        currentWeightKg: curNum,
        targetWeightKg: tarNum,
        createdAt: getOffsetDateISO(0),
        isOffline: false,
      });
    } catch {
      // Gracefully fall back to offline smart plan if network drops or server unavailable
      onSaveGuide(
        buildOfflineMealGuide({
          currentWeightKg: curNum,
          targetWeightKg: tarNum,
          profile,
          preference: preference.trim(),
        })
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!activeGuide) return;
    const goal: UserProfile['goal'] =
      activeGuide.goalDirection === 'ozish'
        ? 'ozish'
        : activeGuide.goalDirection === 'semirish'
          ? 'massa'
          : 'saqlash';
    onApplyTargets({
      weightKg: activeGuide.currentWeightKg,
      targetWeightKg: activeGuide.targetWeightKg,
      dailyCalories: activeGuide.dailyCalories,
      dailyProtein: activeGuide.dailyProtein,
      dailyCarbs: activeGuide.dailyCarbs,
      dailyFat: activeGuide.dailyFat,
      goal,
    });
    setApplied(true);
  }

  async function handleCopy() {
    if (!activeGuide) return;
    const lines = [
      `TaomAI Qo‘llanma: ${activeGuide.goalTitle}`,
      `Maqsad: ${activeGuide.dailyCalories} kkal/kun (O:${activeGuide.dailyProtein}g · U:${activeGuide.dailyCarbs}g · Y:${activeGuide.dailyFat}g)`,
      `Taxminiy muddat: ${activeGuide.estimatedWeeks}`,
      '',
      ...activeGuide.meals.map((m) => `• ${m.mealType}: ${m.title} (${m.portion}, ~${m.calories} kkal)`),
      '',
      `Ko‘proq yeyish tavsiya etiladi: ${activeGuide.recommendedFoods.join(', ')}`,
      `Cheklash kerak: ${activeGuide.limitFoods.join(', ')}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  }

  function handleAddShopForm(e: FormEvent) {
    e.preventDefault();
    const cleaned = newShopItem.trim();
    if (!cleaned) return;
    onAddShoppingItems([cleaned]);
    setNewShopItem('');
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-settle">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {isOnline ? 'Shaxsiy ovqatlanish rejasi · Onlayn va oflayn ishlaydi' : 'Oflayn reja generatori faol'}
        </p>
        <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          AI qo‘llanma
        </h1>
      </div>

      {/* Form card */}
      <form
        onSubmit={handleGenerate}
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="guide-current"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Hozirgi vazningiz (kg)
            </label>
            <input
              id="guide-current"
              type="number"
              step="0.5"
              min={30}
              max={250}
              required
              value={currentWeight}
              onChange={(e) => setCurrentWeight(e.target.value)}
              placeholder="76"
              className="w-full min-h-[48px] px-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="hidden sm:flex sm:col-span-1 h-[48px] items-center justify-center text-slate-400 dark:text-slate-500">
            <ArrowRight size={20} />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="guide-target"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Bo‘lmoqchi bo‘lgan vazningiz (kg)
            </label>
            <input
              id="guide-target"
              type="number"
              step="0.5"
              min={30}
              max={250}
              required
              value={targetWeight}
              onChange={(e) => setTargetWeight(e.target.value)}
              placeholder="72"
              className="w-full min-h-[48px] px-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-teal-700 dark:text-teal-400">{directionLabel}</p>
            {bmiInfo && (
              <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                TVI: {bmiInfo.value} ({bmiInfo.label}) · Sog‘lom oraliq: {healthyRange.min}–{healthyRange.max} kg
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setCurrentWeight(String(preset.current));
                  setTargetWeight(String(preset.target));
                  setError(null);
                }}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="guide-pref"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
          >
            Qo‘shimcha istak yoki cheklov (ixtiyoriy)
          </label>
          <input
            id="guide-pref"
            type="text"
            value={preference}
            onChange={(e) => setPreference(e.target.value)}
            placeholder="Masalan: sut mahsulotlarini yemayman, nonushta tez tayyorlanadigan bo‘lsin..."
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-start gap-2.5">
            <AlertCircle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Shaxsiy ovqatlanish rejasi tuzilmoqda...
            </>
          ) : isOnline ? (
            'AI bilan shaxsiy reja tuzish (batafsil)'
          ) : (
            'Oflayn rejani saqlash'
          )}
        </button>
      </form>

      {/* Instant & AI-generated guide */}
      {activeGuide && (
        <div className="space-y-5 animate-settle">
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {activeGuide.currentWeightKg} kg → {activeGuide.targetWeightKg} kg · Taxminan {activeGuide.estimatedWeeks}
                  {activeGuide.isOffline ? ' · Tezkor reja' : ' · AI shaxsiy reja'}
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {activeGuide.goalTitle}
                </h2>
                {activeGuide.summary && (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    {activeGuide.summary}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  title="Chop etish yoki PDF saqlash"
                >
                  <Printer size={14} />
                  Chop etish
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check size={14} className="text-teal-700 dark:text-teal-400" /> : <Copy size={14} />}
                  {copied ? 'Nusxa olindi' : 'Nusxa'}
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {applied ? <Check size={14} /> : <SlidersHorizontal size={14} />}
                  {applied ? 'Qo‘llandi' : 'Maqsadga qo‘llash'}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Kunlik me’yor</p>
                <p className="text-lg font-extrabold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                  {activeGuide.dailyCalories} kkal
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Oqsil</p>
                <p className="text-lg font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                  {activeGuide.dailyProtein} g
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Uglevod</p>
                <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {activeGuide.dailyCarbs} g
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Yog‘</p>
                <p className="text-lg font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                  {activeGuide.dailyFat} g
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kunlik nimalar yeyish kerak
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeGuide.currentWeightKg} kg → {activeGuide.targetWeightKg} kg
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeGuide.meals.map((meal, idx) => (
                <div
                  key={`${meal.mealType}-${idx}`}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {meal.mealType} · {meal.portion}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {meal.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {meal.reason}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      ~{meal.calories} kkal
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickLogGuideMeal(meal)}
                      className="no-print min-h-[34px] px-3 rounded-lg bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-700 dark:hover:bg-teal-600 text-teal-800 dark:text-teal-300 hover:text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Plus size={13} />
                      Kundalikka
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  Ko‘proq iste’mol qiling
                </h3>
                <button
                  type="button"
                  onClick={() => onAddShoppingItems(activeGuide.recommendedFoods)}
                  className="no-print text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBasket size={13} />
                  Xaridga qo‘shish
                </button>
              </div>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeGuide.recommendedFoods.map((food, i) => (
                  <li key={`${food}-${i}`} className="flex items-start gap-2">
                    <Check size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{food}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                Kamaytirish yoki cheklash kerak
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeGuide.limitFoods.map((food, i) => (
                  <li key={`${food}-${i}`} className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold leading-5">–</span>
                    <span>{food}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {activeGuide.tips.length > 0 && (
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Foydali maslahatlar
              </h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeGuide.tips.map((tip, i) => (
                  <li key={`${tip}-${i}`}>
                    <span className="font-mono text-xs text-teal-700 dark:text-teal-400 mr-2">
                      0{i + 1}.
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
              <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                Eslatma: bu ma’lumotlar umumiy yo‘riqnoma sifatida beriladi. Agar surunkali kasallik yoki keskin vazn o‘zgarishi bo‘lsa, shifokor yoki diyetolog bilan maslahatlashing.
              </p>
            </section>
          )}
        </div>
      )}

      {/* Offline Bozor ro'yxati (Shopping list) */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Bozor ro‘yxati
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rejadagi mahsulotlarni belgilab, do‘konda oflayn ko‘rishingiz mumkin.
            </p>
          </div>
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearCheckedShopping}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Olinganlarni tozalash ({checkedCount})
            </button>
          )}
        </div>

        <form onSubmit={handleAddShopForm} className="flex items-center gap-2">
          <input
            type="text"
            value={newShopItem}
            onChange={(e) => setNewShopItem(e.target.value)}
            placeholder="Mahsulot qo‘shish (masalan: tuxum, grechka)..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} />
            Qo‘shish
          </button>
        </form>

        {shoppingList.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Hozircha ro‘yxat bo‘sh. Yuqoridagi rejadan «Xaridga qo‘shish» tugmasini bosing yoki mahsulot yozing.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {shoppingList.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleShoppingItem(item.id)}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      item.checked
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {item.checked && <Check size={13} />}
                  </span>
                  <span
                    className={`text-sm truncate ${
                      item.checked
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveShoppingItem(item.id)}
                  aria-label={`${item.name} o‘chirish`}
                  className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
