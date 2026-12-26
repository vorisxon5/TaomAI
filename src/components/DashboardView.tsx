import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Compass,
  Copy,
  Droplets,
  Flame,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { DailyExtras, MealEntry, MealType, UserProfile } from '../types';
import { FOOD_IMAGES, FREE_DAILY_SCAN_LIMIT, MEAL_TYPE_LABELS, MEAL_TYPE_ORDER } from '../data/foods';
import {
  calculateLoggingStreak,
  formatUzbekDayShort,
  formatUzbekFullDate,
  getOffsetDateISO,
  sumMealsNutrition,
} from '../utils/nutrition';
import { FoodImage } from './FoodImage';

interface DashboardViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  profile: UserProfile;
  meals: MealEntry[];
  extrasByDate: Record<string, DailyExtras>;
  isPro: boolean;
  scansUsedToday: number;
  onDeleteMeal: (id: string) => void;
  onEditMeal: (meal: MealEntry) => void;
  onUpdateServings: (id: string, delta: number) => void;
  onAdjustWater: (date: string, deltaMl: number) => void;
  onSetWater: (date: string, waterMl: number) => void;
  onAdjustBurned: (date: string, deltaKcal: number) => void;
  onOpenScanner: (mealType?: MealType) => void;
  onOpenCatalog: (mealType?: MealType) => void;
  onOpenGuide: () => void;
  onOpenPro: () => void;
  onOpenSearch: () => void;
  onCopyPreviousDay: (targetDate: string) => void;
}

export function DashboardView({
  selectedDate,
  onSelectDate,
  profile,
  meals,
  extrasByDate,
  isPro,
  scansUsedToday,
  onDeleteMeal,
  onEditMeal,
  onUpdateServings,
  onAdjustWater,
  onSetWater,
  onAdjustBurned,
  onOpenScanner,
  onOpenCatalog,
  onOpenGuide,
  onOpenPro,
  onOpenSearch,
  onCopyPreviousDay,
}: DashboardViewProps) {
  const [burnInputOpen, setBurnInputOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const streak = calculateLoggingStreak(meals);

  const dayDates = Array.from({ length: 7 }, (_, i) => getOffsetDateISO(i - 6));
  const todayMeals = meals.filter((m) => m.date === selectedDate);
  const totals = sumMealsNutrition(todayMeals);
  const extras = extrasByDate[selectedDate] ?? { waterMl: 0, burnedCalories: 0 };

  const adjustedGoal = profile.dailyCalories + extras.burnedCalories;
  const remaining = adjustedGoal - totals.calories;
  const isOver = remaining < 0;
  const progressPct = Math.min(100, Math.max(0, (totals.calories / Math.max(1, adjustedGoal)) * 100));

  const size = 196;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progressPct / 100) * circumference;

  const waterPct = Math.min(100, Math.round((extras.waterMl / Math.max(1, profile.dailyWaterMl)) * 100));
  const glassCount = Math.round(extras.waterMl / 250);
  const targetGlasses = Math.ceil(profile.dailyWaterMl / 250);

  const weeklyTotals = dayDates.map((date) => {
    const daySum = sumMealsNutrition(meals.filter((m) => m.date === date));
    const dayWater = extrasByDate[date]?.waterMl ?? 0;
    const { weekday, day } = formatUzbekDayShort(date);
    return { date, weekday, day, calories: daySum.calories, protein: daySum.protein, waterMl: dayWater };
  });
  const activeDays = weeklyTotals.filter((d) => d.calories > 0);
  const avgWeeklyCalories = activeDays.length
    ? Math.round(activeDays.reduce((s, d) => s + d.calories, 0) / activeDays.length)
    : 0;
  const avgWeeklyProtein = activeDays.length
    ? Math.round(activeDays.reduce((s, d) => s + d.protein, 0) / activeDays.length)
    : 0;
  const daysOnTarget = activeDays.filter(
    (d) => d.calories >= profile.dailyCalories * 0.8 && d.calories <= profile.dailyCalories * 1.1
  ).length;
  const avgWeeklyWater = weeklyTotals.filter((d) => d.waterMl > 0).length
    ? weeklyTotals.filter((d) => d.waterMl > 0).reduce((s, d) => s + d.waterMl, 0) /
      weeklyTotals.filter((d) => d.waterMl > 0).length
    : 0;
  const maxWeekly = Math.max(profile.dailyCalories * 1.15, ...weeklyTotals.map((d) => d.calories), 1);

  const macroKcalTotal = Math.max(1, totals.protein * 4 + totals.carbs * 4 + totals.fat * 9);
  const protPct = totals.calories > 0 ? Math.round(((totals.protein * 4) / macroKcalTotal) * 100) : 0;
  const carbPct = totals.calories > 0 ? Math.round(((totals.carbs * 4) / macroKcalTotal) * 100) : 0;
  const fatPct = totals.calories > 0 ? Math.max(0, 100 - protPct - carbPct) : 0;

  const macroRows = [
    {
      label: 'Oqsil',
      value: totals.protein,
      target: profile.dailyProtein,
      barClass: 'bg-sky-600 dark:bg-sky-500',
      trackClass: 'bg-sky-100 dark:bg-sky-950/70',
      textClass: 'text-sky-700 dark:text-sky-400',
    },
    {
      label: 'Uglevod',
      value: totals.carbs,
      target: profile.dailyCarbs,
      barClass: 'bg-amber-600 dark:bg-amber-500',
      trackClass: 'bg-amber-100 dark:bg-amber-950/70',
      textClass: 'text-amber-700 dark:text-amber-400',
    },
    {
      label: 'Yog‘',
      value: totals.fat,
      target: profile.dailyFat,
      barClass: 'bg-rose-600 dark:bg-rose-500',
      trackClass: 'bg-rose-100 dark:bg-rose-950/70',
      textClass: 'text-rose-700 dark:text-rose-400',
    },
  ];

  async function handleCopyDailySummary() {
    const text = [
      `TaomAI — ${formatUzbekFullDate(selectedDate)}`,
      `Yeyilgan: ${totals.calories} / ${adjustedGoal} kkal (${isOver ? `${Math.abs(remaining)} ortiqcha` : `${remaining} qoldi`})`,
      `Oqsil: ${Math.round(totals.protein)}g · Uglevod: ${Math.round(totals.carbs)}g · Yog‘: ${Math.round(totals.fat)}g`,
      `Suv: ${(extras.waterMl / 1000).toFixed(2)} L / ${(profile.dailyWaterMl / 1000).toFixed(2)} L`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {streak > 0 ? `${streak} kunlik ketma-ketlik · ` : ''}
              {isPro ? 'TaomAI Pro' : `AI limit: ${Math.max(0, FREE_DAILY_SCAN_LIMIT - scansUsedToday)}/${FREE_DAILY_SCAN_LIMIT} qoldi`}
            </p>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {formatUzbekFullDate(selectedDate)}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 flex items-center gap-2 whitespace-nowrap cursor-pointer"
              title="Tezkor qidiruv (Ctrl+K)"
            >
              <Search size={14} />
              <span className="hidden sm:inline">Tez qidiruv</span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                Ctrl+K
              </kbd>
            </button>
            <button
              type="button"
              onClick={handleCopyDailySummary}
              className="md:hidden min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copiedSummary ? <Check size={14} className="text-teal-700 dark:text-teal-400" /> : <Copy size={14} />}
              Ulashish
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Haftalik kunlar">
            {dayDates.map((date) => {
              const { weekday, day } = formatUzbekDayShort(date);
              const active = date === selectedDate;
              return (
                <button
                  key={date}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectDate(date)}
                  className={`min-w-[46px] min-h-[54px] px-2.5 py-2 rounded-xl flex flex-col items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-teal-700 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className={`text-[11px] font-medium ${active ? 'text-slate-300 dark:text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {weekday}
                  </span>
                  <span className="text-sm font-bold tabular-nums mt-0.5">{day}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6">
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
              <div className="relative shrink-0" style={{ width: size, height: size }}>
                <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth={stroke}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={isOver ? '#DC2626' : '#0D9488'}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className={`text-xs font-medium ${isOver ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
                    {isOver ? 'Ortiqcha' : 'Qolgan'}
                  </span>
                  <span
                    className={`mt-0.5 text-3xl font-extrabold font-mono tabular-nums tracking-tight ${
                      isOver ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {Math.abs(remaining).toLocaleString('uz-UZ')}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">kkal</span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-1 lg:grid-cols-3 xl:grid-cols-1 gap-3 text-center sm:text-left lg:text-center xl:text-left">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Maqsad</p>
                    <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {profile.dailyCalories.toLocaleString('uz-UZ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Yeyilgan</p>
                    <p className="text-base font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                      {totals.calories.toLocaleString('uz-UZ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Sarflangan</p>
                    <button
                      type="button"
                      onClick={() => setBurnInputOpen((v) => !v)}
                      className="text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                      title="Mashq kaloriyasini o‘zgartirish"
                    >
                      +{extras.burnedCalories}
                    </button>
                  </div>
                </div>

                {burnInputOpen && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Flame size={14} className="text-amber-600 dark:text-amber-400" />
                        Sarflangan kaloriya
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAdjustBurned(selectedDate, -100)}
                          className="min-w-[40px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer text-xs font-mono"
                        >
                          -100
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustBurned(selectedDate, 100)}
                          className="min-w-[40px] min-h-[34px] rounded-lg bg-amber-600 text-white hover:bg-amber-700 flex items-center justify-center cursor-pointer text-xs font-mono px-2.5"
                        >
                          +100
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Yurish 30d (+140)', kcal: 140 },
                        { label: 'Yugurish 20d (+220)', kcal: 220 },
                        { label: 'Zal 45d (+280)', kcal: 280 },
                      ].map((ex) => (
                        <button
                          key={ex.label}
                          type="button"
                          onClick={() => onAdjustBurned(selectedDate, ex.kcal)}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer transition-colors"
                        >
                          {ex.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4">
              {macroRows.map((macro) => {
                const pct = Math.min(100, Math.round((macro.value / Math.max(1, macro.target)) * 100));
                return (
                  <div key={macro.label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{macro.label}</span>
                      <span className={`text-[11px] font-mono tabular-nums font-semibold ${macro.textClass}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className={`h-2 rounded-full ${macro.trackClass} overflow-hidden`}>
                      <div
                        className={`h-full rounded-full ${macro.barClass}`}
                        style={{
                          width: `${pct}%`,
                          transition: 'width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      />
                    </div>
                    <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">{Math.round(macro.value)}g</strong>
                      <span className="text-slate-400 dark:text-slate-500"> / {macro.target}g</span>
                    </p>
                  </div>
                );
              })}
            </div>

            {totals.calories > 0 && (
              <div className="mt-4 space-y-1.5">
                <div className="h-1.5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                  <div className="bg-sky-500 h-full" style={{ width: `${protPct}%` }} />
                  <div className="bg-amber-500 h-full" style={{ width: `${carbPct}%` }} />
                  <div className="bg-rose-500 h-full" style={{ width: `${fatPct}%` }} />
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Balans: Oqsil {protPct}% · Uglevod {carbPct}% · Yog‘ {fatPct}%
                </p>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopyDailySummary}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSummary ? <Check size={14} className="text-teal-700 dark:text-teal-400" /> : <Copy size={14} />}
                {copiedSummary ? 'Natija nusxa olindi' : 'Kunlik natijadan nusxa olish'}
              </button>
              {!isPro && (
                <button
                  type="button"
                  onClick={onOpenPro}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Pro tarif
                </button>
              )}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shrink-0">
                  <Droplets size={20} strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Suv nazorati</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {(extras.waterMl / 1000).toFixed(2)} L / {(profile.dailyWaterMl / 1000).toFixed(2)} L · {glassCount}/{targetGlasses} stakan
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onAdjustWater(selectedDate, -250)}
                  aria-label="250 ml kamaytirish"
                  disabled={extras.waterMl <= 0}
                  className="min-w-[40px] min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Minus size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustWater(selectedDate, 250)}
                  aria-label="250 ml qo‘shish"
                  className="min-h-[42px] px-3 rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  +250
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustWater(selectedDate, 500)}
                  aria-label="500 ml qo‘shish"
                  className="min-h-[42px] px-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/70 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/70 flex items-center text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  +500
                </button>
              </div>
            </div>
            <div className="mt-4 h-2.5 rounded-full bg-cyan-50 dark:bg-cyan-950/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-cyan-600 dark:bg-cyan-500"
                style={{
                  width: `${waterPct}%`,
                  transition: 'width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Suv stakanlari">
              {Array.from({ length: Math.min(12, targetGlasses) }, (_, idx) => {
                const filled = idx < glassCount;
                const mlValue = (idx + 1) * 250;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSetWater(selectedDate, filled && idx === glassCount - 1 ? idx * 250 : mlValue)}
                    title={`${mlValue} ml`}
                    aria-label={`${idx + 1}-stakan suv (${mlValue} ml)`}
                    className={`w-6 h-7 rounded-md border text-[10px] font-mono transition-colors cursor-pointer ${
                      filled
                        ? 'bg-cyan-600 border-cyan-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400 hover:border-cyan-400'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5">
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">So‘nggi 7 kun</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Maqsad: {profile.dailyCalories} kkal
              </span>
            </div>

            <div className="relative h-36 flex items-end gap-2 pt-4">
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-300 dark:border-slate-700 pointer-events-none"
                style={{ bottom: `${(profile.dailyCalories / maxWeekly) * 100}%` }}
                aria-hidden="true"
              />
              {weeklyTotals.map((item) => {
                const heightPct = item.calories > 0 ? Math.max(8, (item.calories / maxWeekly) * 100) : 4;
                const isSelected = item.date === selectedDate;
                const over = item.calories > profile.dailyCalories;
                return (
                  <button
                    key={item.date}
                    type="button"
                    onClick={() => onSelectDate(item.date)}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                    title={`${item.day} ${item.weekday}: ${item.calories} kkal`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[28px] rounded-t-lg transition-colors ${
                          item.calories === 0
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : isSelected
                              ? over
                                ? 'bg-red-600'
                                : 'bg-teal-700 dark:bg-teal-500'
                              : over
                                ? 'bg-red-200 dark:bg-red-900/70 group-hover:bg-red-300'
                                : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-teal-200 dark:group-hover:bg-teal-800'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        isSelected ? 'text-slate-900 dark:text-slate-100 font-bold' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.weekday}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">O‘rtacha kun</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {avgWeeklyCalories} kkal
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">O‘rtacha oqsil</p>
                <p className="text-sm font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                  {avgWeeklyProtein} g
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Maqsadga mos</p>
                <p className="text-sm font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                  {daysOnTarget}/{activeDays.length || 7} kun
                </p>
              </div>
            </div>
            {avgWeeklyWater > 0 && (
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                O‘rtacha suv: {(avgWeeklyWater / 1000).toFixed(2)} L / kun
              </p>
            )}
          </section>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <section className="relative overflow-hidden rounded-3xl bg-slate-900 text-white min-h-[168px] flex items-center">
            <img
              src={FOOD_IMAGES.plov}
              alt="O‘zbek palovi va achchiq-chuchuk salati"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/75 to-slate-900/35" />
            <div className="relative z-10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
              <div className="max-w-md">
                <p className="text-xs font-medium text-teal-300">Aqlli tahlil · Milliy va xalqaro taomlar</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-balance">
                  Taomni rasmga oling yoki nomini yozing
                </h2>
                <p className="mt-1.5 text-sm text-slate-200">
                  Osh, somsa, lag‘mon yoki istalgan taomning kaloriya va oqsilini bir necha soniyada aniqlang.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenScanner()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Camera size={17} />
                  Rasm / AI
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCatalog()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors backdrop-blur-sm"
                >
                  <BookOpen size={16} />
                  Bazadan
                </button>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Compass size={22} strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    AI qo‘llanma
                  </h2>
                  <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {profile.weightKg} kg → {profile.targetWeightKg} kg
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Ozish yoki vazn yig‘ish uchun kuniga nimalar yeyish kerakligini AI tuzib beradi.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenGuide}
              className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Reja tuzish
              <ArrowRight size={15} />
            </button>
          </section>

          {todayMeals.length === 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Bu kun uchun hali taom kiritilmagan. Oldingi kun ovqatlarini bitta tugmada ko‘chirishingiz mumkin.
              </p>
              <button
                type="button"
                onClick={() => onCopyPreviousDay(selectedDate)}
                className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-800 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Copy size={14} />
                Oldingi kunni nusxalash
              </button>
            </div>
          )}

          <section className="space-y-4">
            {MEAL_TYPE_ORDER.map((mealType) => {
              const groupMeals = todayMeals.filter((m) => m.mealType === mealType);
              const groupCalories = sumMealsNutrition(groupMeals).calories;

              return (
                <div
                  key={mealType}
                  className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                >
                  <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {MEAL_TYPE_LABELS[mealType]}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {groupCalories} kkal
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenScanner(mealType)}
                      className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                      Qo‘shish
                    </button>
                  </div>

                  {groupMeals.length === 0 ? (
                    <div className="px-5 py-5 flex items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
                      <span>Hali ovqat kiritilmagan</span>
                      <button
                        type="button"
                        onClick={() => onOpenCatalog(mealType)}
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Taomlar bazasidan tanlash
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {groupMeals.map((meal) => {
                        const kcal = Math.round(meal.calories * meal.servings);
                        const prot = Math.round(meal.protein * meal.servings);
                        const carb = Math.round(meal.carbs * meal.servings);
                        const fat = Math.round(meal.fat * meal.servings);
                        return (
                          <div key={meal.id} className="px-5 py-3.5 flex items-center gap-3.5">
                            <FoodImage src={meal.imageUrl} alt={meal.name} className="w-12 h-12 rounded-xl" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {meal.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                {meal.time} · {meal.portionLabel}
                                {meal.servings !== 1 ? ` × ${meal.servings}` : ''} · O:{prot} U:{carb} Y:{fat}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="hidden sm:flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => onUpdateServings(meal.id, -0.5)}
                                  aria-label="Porsiyani kamaytirish"
                                  disabled={meal.servings <= 0.5}
                                  className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                                >
                                  <Minus size={12} />
                                </button>
                                <span className="px-1.5 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 min-w-[28px] text-center">
                                  {meal.servings}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateServings(meal.id, 0.5)}
                                  aria-label="Porsiyani oshirish"
                                  className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Plus size={12} />
                                </button>
                              </div>
                              <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 min-w-[66px] text-right">
                                {kcal} kkal
                              </span>
                              <button
                                type="button"
                                onClick={() => onEditMeal(meal)}
                                aria-label={`${meal.name} tahrirlash`}
                                className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMeal(meal.id)}
                                aria-label={`${meal.name} o‘chirish`}
                                className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
