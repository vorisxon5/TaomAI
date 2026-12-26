import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowRight, Check, Download, FileSpreadsheet, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import type { ActivityLevel, AppState, Gender, GoalMode, ThemeMode, UserProfile, WeightLogEntry } from '../types';
import { FREE_DAILY_SCAN_LIMIT } from '../data/foods';
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateBMI,
  calculateNutritionTargets,
  formatUzbekDayShort,
  getHealthyWeightRange,
} from '../utils/nutrition';
import { buildOfflineMealGuide } from '../utils/offlineGuide';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  profile: UserProfile;
  weightLogs: WeightLogEntry[];
  isPro: boolean;
  scansUsedToday: number;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onOpenPro: () => void;
  onSaveProfile: (next: UserProfile) => void;
  onAddWeightLog: (weightKg: number) => void;
  onExportData: () => void;
  onExportCsv: () => void;
  onImportData: (imported: Partial<AppState>) => void;
  onOpenGuide: () => void;
  onResetAll: () => void;
}

export function ProfileView({
  profile,
  weightLogs,
  isPro,
  scansUsedToday,
  theme,
  onChangeTheme,
  onOpenPro,
  onSaveProfile,
  onAddWeightLog,
  onExportData,
  onExportCsv,
  onImportData,
  onOpenGuide,
  onResetAll,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [age, setAge] = useState(profile.age);
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [weightKg, setWeightKg] = useState(profile.weightKg);
  const [targetWeightKg, setTargetWeightKg] = useState(profile.targetWeightKg);
  const [activity, setActivity] = useState<ActivityLevel>(profile.activity);
  const [goal, setGoal] = useState<GoalMode>(profile.goal);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newWeight, setNewWeight] = useState(String(profile.weightKg));
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const bmi = calculateBMI(weightKg, heightCm);
  const healthyRange = getHealthyWeightRange(heightCm);
  const livePlan = useMemo(() => {
    if (weightKg < 30 || weightKg > 250 || targetWeightKg < 30 || targetWeightKg > 250) {
      return null;
    }
    return buildOfflineMealGuide({
      currentWeightKg: weightKg,
      targetWeightKg,
      profile: {
        ...profile,
        gender,
        age,
        heightCm,
        weightKg,
        targetWeightKg,
        activity,
        goal,
      },
    });
  }, [weightKg, targetWeightKg, gender, age, heightCm, activity, goal, profile]);

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<AppState>;
        if (!parsed || typeof parsed !== 'object' || (!parsed.profile && !Array.isArray(parsed.meals))) {
          setImportError('Noto‘g‘ri zaxira fayli tanlandi.');
          return;
        }
        onImportData(parsed);
      } catch {
        setImportError('JSON faylini o‘qib bo‘lmadi.');
      } finally {
        if (importInputRef.current) importInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  const previewTargets = calculateNutritionTargets({
    gender,
    age,
    heightCm,
    weightKg,
    activity,
    goal,
  });

  function handleSave(e: FormEvent) {
    e.preventDefault();
    onSaveProfile({
      name: name.trim() || 'Foydalanuvchi',
      gender,
      age,
      heightCm,
      weightKg,
      targetWeightKg,
      activity,
      goal,
      ...previewTargets,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  }

  function handleLogWeight(e: FormEvent) {
    e.preventDefault();
    const val = Number(newWeight);
    if (!Number.isFinite(val) || val < 30 || val > 250) return;
    onAddWeightLog(Math.round(val * 10) / 10);
    setWeightKg(Math.round(val * 10) / 10);
  }

  const sortedLogs = [...weightLogs].sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  const minW = sortedLogs.length ? Math.min(...sortedLogs.map((l) => l.weightKg), targetWeightKg) - 1 : 60;
  const maxW = sortedLogs.length ? Math.max(...sortedLogs.map((l) => l.weightKg), targetWeightKg) + 1 : 85;
  const rangeW = Math.max(1, maxW - minW);

  const polylinePoints = sortedLogs
    .map((entry, idx) => {
      const x = sortedLogs.length === 1 ? 160 : (idx / (sortedLogs.length - 1)) * 280 + 20;
      const y = 92 - ((entry.weightKg - minW) / rangeW) * 70;
      return `${x},${y}`;
    })
    .join(' ');

  const inputCls =
    'w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-settle">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mifflin-St Jeor formulasi asosida</p>
        <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profil va maqsadlar
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Ism
              </label>
              <input
                id="p-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Jins</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(['erkak', 'ayol'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      gender === g
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {g === 'erkak' ? 'Erkak' : 'Ayol'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="p-age" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yosh
              </label>
              <input
                id="p-age"
                type="number"
                min={12}
                max={100}
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 0)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="p-height" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Bo‘y (sm)
              </label>
              <input
                id="p-height"
                type="number"
                min={120}
                max={240}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="p-weight" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Vazn (kg)
              </label>
              <input
                id="p-weight"
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="p-target" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Maqsad (kg)
              </label>
              <input
                id="p-target"
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(Number(e.target.value) || 0)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>

          {livePlan && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 p-4 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Kunlik nimalar yeyish kerak ({weightKg} kg → {targetWeightKg} kg)
                </p>
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  Batafsil reja
                  <ArrowRight size={13} />
                </button>
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {livePlan.meals.map((m, i) => (
                  <div key={`${m.mealType}-${i}`} className="py-2 flex items-baseline justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-teal-700 dark:text-teal-400">{m.mealType}: </span>
                      <span className="text-slate-800 dark:text-slate-200">{m.title}</span>
                      <span className="text-slate-500 dark:text-slate-400"> · {m.portion}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      ~{m.calories} kkal
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">Maqsad turi</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['ozish', 'saqlash', 'massa'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    goal === g
                      ? 'border-teal-700 bg-teal-50/70 dark:bg-teal-950/50 dark:border-teal-600'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{GOAL_LABELS[g].label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{GOAL_LABELS[g].desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">Faollik darajasi</span>
            <div className="grid grid-cols-2 gap-2">
              {(['kam', 'ortacha', 'faol', 'juda_faol'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setActivity(a)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    activity === a
                      ? 'border-slate-900 bg-slate-900 dark:bg-teal-700 dark:border-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <p className="text-xs font-semibold">{ACTIVITY_LABELS[a].label}</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      activity === a ? 'text-slate-300 dark:text-teal-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {ACTIVITY_LABELS[a].desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Kunlik me’yor</p>
              <p className="text-lg font-extrabold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {previewTargets.dailyCalories} kkal
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Oqsil</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {previewTargets.dailyProtein} g
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Uglevod</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {previewTargets.dailyCarbs} g
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Yog‘ / Suv</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {previewTargets.dailyFat}g · {(previewTargets.dailyWaterMl / 1000).toFixed(1)}L
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Check size={17} />
            {savedNotice ? 'Maqsadlar saqlandi!' : 'Hisoblab saqlash'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-6">
          {/* PWA Install & Offline Card */}
          <PWAInstallButton variant="card" />

          {/* BMI / TVI Card */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Tana vazn indeksi (TVI)</h2>
              <span
                className={`text-xs font-semibold ${
                  bmi.tone === 'good'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : bmi.tone === 'info'
                      ? 'text-sky-700 dark:text-sky-400'
                      : bmi.tone === 'warn'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {bmi.label}
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {bmi.value}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Bo‘yingiz uchun sog‘lom vazn: <strong className="text-slate-800 dark:text-slate-200 font-mono">{healthyRange.min}–{healthyRange.max} kg</strong>
              </span>
            </div>
          </section>

          {/* Theme selector card */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Ko‘rinish (tema)</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  theme === 'light'
                    ? 'border-teal-700 bg-teal-50 text-teal-800'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Sun size={16} />
                Yorug‘ (Light)
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  theme === 'dark'
                    ? 'border-teal-600 bg-teal-950/60 text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Moon size={16} />
                Qorong‘i (Dark)
              </button>
            </div>
          </section>

          {/* Subscription Status Card */}
          <section className="bg-slate-900 dark:bg-slate-800 text-white rounded-3xl p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold">{isPro ? 'TaomAI Pro faol' : 'Bepul tarif'}</h2>
              <span className="text-xs font-mono tabular-nums text-teal-300">
                {isPro ? 'Cheksiz' : `${Math.max(0, FREE_DAILY_SCAN_LIMIT - scansUsedToday)}/${FREE_DAILY_SCAN_LIMIT} qoldi`}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isPro
                ? 'Bugun va har kuni cheksiz AI rasm hamda matn tahlilidan foydalanishingiz mumkin.'
                : `Bepul tarifda kuniga ${FREE_DAILY_SCAN_LIMIT} ta AI tahlil beriladi. Cheksiz tahlil uchun Pro tarifni ko‘ring.`}
            </p>
            <button
              type="button"
              onClick={onOpenPro}
              className="w-full min-h-[42px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {isPro ? 'Tarifni boshqarish' : 'TaomAI Pro tariflarini ko‘rish'}
            </button>
          </section>

          {/* Weight tracker */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Vazn dinamikasi</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Maqsad: {targetWeightKg} kg
              </span>
            </div>

            {sortedLogs.length > 0 && (
              <svg viewBox="0 0 320 116" className="w-full h-32" aria-label="Vazn grafigi">
                <line
                  x1="12"
                  x2="308"
                  y1={92 - ((targetWeightKg - minW) / rangeW) * 70}
                  y2={92 - ((targetWeightKg - minW) / rangeW) * 70}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeDasharray="4 4"
                />
                <polyline
                  fill="none"
                  stroke="#0D9488"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
                {sortedLogs.map((entry, idx) => {
                  const x = sortedLogs.length === 1 ? 160 : (idx / (sortedLogs.length - 1)) * 280 + 20;
                  const y = 92 - ((entry.weightKg - minW) / rangeW) * 70;
                  const { day, month } = formatUzbekDayShort(entry.date);
                  return (
                    <g key={entry.id}>
                      <circle
                        cx={x}
                        cy={y}
                        r="4"
                        fill="#0D9488"
                        className="stroke-white dark:stroke-slate-900"
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        className="fill-slate-800 dark:fill-slate-200 text-[10px] font-mono"
                      >
                        {entry.weightKg}
                      </text>
                      <text x={x} y="112" textAnchor="middle" className="fill-slate-400 dark:fill-slate-500 text-[9px]">
                        {day} {month}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}

            <form onSubmit={handleLogWeight} className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                aria-label="Bugungi vazn (kg)"
                className={`${inputCls} flex-1 font-mono tabular-nums`}
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Vazn yozish
              </button>
            </form>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Ma’lumotlar boshqaruvi</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Hozirda barcha yozuvlaringiz shu qurilmada saqlanadi. Xohlasangiz zaxira nusxa yuklab oling yoki oldingi nusxadan tiklang.
            </p>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            {importError && (
              <p className="text-xs text-red-600 dark:text-red-400">{importError}</p>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onExportData}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download size={14} />
                Eksport (JSON)
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Upload size={14} />
                Tiklash (JSON)
              </button>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="w-full min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-800 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FileSpreadsheet size={15} />
              Hisobotni yuklab olish (Excel / CSV)
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full min-h-[42px] px-4 rounded-xl border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw size={14} />
              Barcha ma’lumotlarni tozalash
            </button>
          </section>

          <section className="hidden md:block bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Kompyuter tugmalari</h2>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center justify-between">
                <span>Tezkor qidiruv va taom qo‘shish</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Ctrl + K</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Bo‘limlarga o‘tish</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">1 – 5</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Rasmni skanerga joylash</span>
                <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Ctrl + V</kbd>
              </div>
            </div>
          </section>
        </div>
      </div>

      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4">
            <h3 id="reset-dialog-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Barcha ma’lumotlarni tozalaysizmi?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Kundalikdagi barcha ovqatlar, suv yozuvlari va shaxsiy taomlaringiz qayta tiklanmaydi.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer"
              >
                Ha, tozalash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
