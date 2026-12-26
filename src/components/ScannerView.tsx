import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Loader2,
  PenLine,
  RotateCcw,
  Type,
  Upload,
  WifiOff,
} from 'lucide-react';
import type { FoodCatalogItem, MealAnalysisResult, MealEntry, MealType } from '../types';
import { FREE_DAILY_SCAN_LIMIT, MEAL_TYPE_LABELS, MEAL_TYPE_ORDER } from '../data/foods';
import { getCurrentTimeHHMM } from '../utils/nutrition';
import { analyzeMealOffline } from '../utils/offlineAnalyzer';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface ScannerViewProps {
  selectedDate: string;
  initialMealType: MealType;
  customFoods: FoodCatalogItem[];
  isPro: boolean;
  scansUsedToday: number;
  onScanComplete: () => void;
  onOpenPro: () => void;
  onSaveMeal: (entry: MealEntry) => void;
}

const EXAMPLE_PROMPTS = [
  '1 porsiya to‘y oshi va achchiq-chuchuk salati',
  '2 ta go‘shtli tandir somsa',
  '1 kosa qovurma lag‘mon',
  '3 ta qaynatilgan tuxum va 2 bo‘lak non',
];

const SERVING_OPTIONS = [0.5, 1, 1.5, 2];

async function compressImageFile(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Rasmni o‘qishda xatolik yuz berdi.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Rasm formatini ochib bo‘lmadi.'));
      img.onload = () => {
        const maxDim = 1024;
        let width = img.naturalWidth;
        let height = img.naturalHeight;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            base64: dataUrl.replace(/^data:[^;]+;base64,/, ''),
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          base64: compressedUrl.replace(/^data:[^;]+;base64,/, ''),
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ScannerView({
  selectedDate,
  initialMealType,
  customFoods,
  isPro,
  scansUsedToday,
  onScanComplete,
  onOpenPro,
  onSaveMeal,
}: ScannerViewProps) {
  const isOnline = useOnlineStatus();
  const [mode, setMode] = useState<'rasm' | 'matn' | 'qolda'>(isOnline ? 'rasm' : 'matn');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [description, setDescription] = useState('');
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string; previewUrl: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MealAnalysisResult | null>(null);
  const [servings, setServings] = useState(1);
  const [copied, setCopied] = useState(false);

  // Manual quick entry state (works 100% offline)
  const [mName, setMName] = useState('');
  const [mPortion, setMPortion] = useState('1 porsiya');
  const [mKcal, setMKcal] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const remainingFree = Math.max(0, FREE_DAILY_SCAN_LIMIT - scansUsedToday);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (mode !== 'rasm') return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleFileSelect(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Iltimos, faqat rasm faylini (JPG, PNG, WEBP) tanlang.');
      return;
    }
    setError(null);
    setResult(null);
    try {
      const prepared = await compressImageFile(file);
      setImageData(prepared);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Rasmni tayyorlashda xatolik.');
    }
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    handleFileSelect(e.target.files?.[0]);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    handleFileSelect(e.dataTransfer.files?.[0]);
  }

  function tryOfflineTextFallback(note?: string): boolean {
    const offlineResult = analyzeMealOffline(description, customFoods);
    if (offlineResult) {
      if (note) offlineResult.advice = note;
      setResult(offlineResult);
      return true;
    }
    return false;
  }

  async function handleAnalyze() {
    if (mode === 'matn' && !isOnline) {
      setError(null);
      setServings(1);
      if (!description.trim()) {
        setError('Taom nomi va taxminiy porsiyasini kiriting.');
        return;
      }
      if (!tryOfflineTextFallback()) {
        setError('Oflayn bazada bu taom topilmadi. «Qo‘lda» bo‘limidan yoki «Taomlar» bazasidan kiriting.');
      }
      return;
    }

    if (mode === 'rasm' && !isOnline) {
      setError('Rasm tahlili uchun internet kerak. Oflayn rejimda «Matn orqali» yoki «Qo‘lda» bo‘limidan foydalaning.');
      return;
    }

    if (!isPro && remainingFree <= 0) {
      onOpenPro();
      return;
    }
    if (mode === 'rasm' && !imageData) {
      setError('Avval taom rasmini yuklang.');
      return;
    }
    if (mode === 'matn' && !description.trim()) {
      setError('Taom nomi va taxminiy porsiyasini kiriting.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setServings(1);

    try {
      const response = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: description.trim(),
          imageBase64: mode === 'rasm' ? imageData?.base64 : undefined,
          mimeType: mode === 'rasm' ? imageData?.mimeType : undefined,
        }),
      });

      const payload = (await response.json()) as MealAnalysisResult & { error?: string };
      if (!response.ok) {
        if (mode === 'matn' && tryOfflineTextFallback('AI serveri band bo‘lgani uchun oflayn baza asosida hisoblandi.')) {
          return;
        }
        throw new Error(payload.error || 'Tahlil qilishda xatolik yuz berdi.');
      }

      setResult(payload);
      onScanComplete();
    } catch (e) {
      if (mode === 'matn' && tryOfflineTextFallback('Internet uzilgani uchun oflayn baza asosida hisoblandi.')) {
        return;
      }
      setError(e instanceof Error ? e.message : 'Server bilan aloqa uzildi. Qayta urinib ko‘ring.');
    } finally {
      setLoading(false);
    }
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const kcal = Math.round(Number(mKcal));
    if (!mName.trim()) {
      setError('Taom nomini kiriting.');
      return;
    }
    if (!Number.isFinite(kcal) || kcal <= 0) {
      setError('Kaloriya miqdorini to‘g‘ri kiriting.');
      return;
    }
    setError(null);
    onSaveMeal({
      id: `manual-${Date.now()}`,
      date: selectedDate,
      time: getCurrentTimeHHMM(),
      mealType,
      name: mName.trim(),
      portionLabel: mPortion.trim() || '1 porsiya',
      servings: 1,
      calories: kcal,
      protein: Math.max(0, Number(mProtein) || 0),
      carbs: Math.max(0, Number(mCarbs) || 0),
      fat: Math.max(0, Number(mFat) || 0),
      source: 'qolda',
    });
  }

  function handleSave() {
    if (!result) return;
    onSaveMeal({
      id: `${result.isOffline ? 'offline' : 'ai'}-${Date.now()}`,
      date: selectedDate,
      time: getCurrentTimeHHMM(),
      mealType,
      name: result.mealName,
      portionLabel: `${result.estimatedWeightGrams} g`,
      servings,
      calories: result.calories,
      protein: result.protein,
      carbs: result.carbs,
      fat: result.fat,
      fiber: result.fiber,
      imageUrl: mode === 'rasm' ? imageData?.previewUrl : undefined,
      source: result.isOffline ? 'katalog' : 'ai',
      healthScore: result.healthScore,
      advice: result.advice,
    });
  }

  async function handleCopyResult() {
    if (!result) return;
    const text = [
      `${result.mealName} (${Math.round(result.calories * servings)} kkal)`,
      `Oqsil: ${(result.protein * servings).toFixed(1)} g · Uglevod: ${(result.carbs * servings).toFixed(1)} g · Yog‘: ${(result.fat * servings).toFixed(1)} g`,
      `Foydalilik: ${result.healthScore}/10`,
      result.advice,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  }

  function handleReset() {
    setResult(null);
    setError(null);
    setImageData(null);
    setDescription('');
    setServings(1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const inputCls =
    'w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-settle">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isOnline
              ? isPro
                ? 'TaomAI Pro · Cheksiz kunlik tahlil'
                : `Bepul tarif · Bugun ${remainingFree} ta tahlil qoldi`
              : 'Oflayn rejim · Mahalliy baza va qo‘lda kiritish'}
          </p>
          <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Taom skaneri
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              setMode('rasm');
              setError(null);
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'rasm'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Camera size={15} />
            Rasm
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('matn');
              setError(null);
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'matn'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Type size={15} />
            Matn
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('qolda');
              setError(null);
              setResult(null);
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'qolda'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <PenLine size={15} />
            Qo‘lda
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/70 text-amber-800 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-2.5">
          <WifiOff size={16} className="shrink-0 mt-0.5" />
          <span>
            Internet aloqasi yo‘q. «Matn» bo‘limida o‘zbek taomlari oflayn baza bo‘yicha hisoblanadi, «Qo‘lda» bo‘limida esa istalgan taomni tez kiritishingiz mumkin.
          </span>
        </div>
      )}

      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">Qaysi mahalga qo‘shiladi?</span>
          <div className="flex flex-wrap gap-1.5">
            {MEAL_TYPE_ORDER.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  mealType === t
                    ? 'bg-slate-900 dark:bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {MEAL_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        {mode === 'qolda' ? (
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="m-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Taom nomi
                </label>
                <input
                  id="m-name"
                  type="text"
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="Masalan: Uy sho‘rvasi"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="m-portion" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Porsiya
                </label>
                <input
                  id="m-portion"
                  type="text"
                  value={mPortion}
                  onChange={(e) => setMPortion(e.target.value)}
                  placeholder="1 kosa (300 g)"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="m-kcal" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Kaloriya (kkal)
                </label>
                <input
                  id="m-kcal"
                  type="number"
                  min={1}
                  required
                  value={mKcal}
                  onChange={(e) => setMKcal(e.target.value)}
                  placeholder="350"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="m-prot" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Oqsil (g)
                </label>
                <input
                  id="m-prot"
                  type="number"
                  min={0}
                  step="0.1"
                  value={mProtein}
                  onChange={(e) => setMProtein(e.target.value)}
                  placeholder="18"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="m-carb" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Uglevod (g)
                </label>
                <input
                  id="m-carb"
                  type="number"
                  min={0}
                  step="0.1"
                  value={mCarbs}
                  onChange={(e) => setMCarbs(e.target.value)}
                  placeholder="40"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="m-fat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Yog‘ (g)
                </label>
                <input
                  id="m-fat"
                  type="number"
                  min={0}
                  step="0.1"
                  value={mFat}
                  onChange={(e) => setMFat(e.target.value)}
                  placeholder="12"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-start gap-2.5">
                <AlertCircle size={17} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Check size={17} />
              Kundalikka saqlash ({MEAL_TYPE_LABELS[mealType]})
            </button>
          </form>
        ) : (
          <>
            {mode === 'rasm' ? (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={onInputChange}
                  className="hidden"
                />
                {!imageData ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={onDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
                      dragActive
                        ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center mb-3">
                      <Upload size={24} strokeWidth={1.8} />
                    </div>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Taom rasmini yuklang yoki suratga oling
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      JPG, PNG yoki WEBP · Kompyuterda Ctrl+V bilan rasm qo‘yishingiz ham mumkin
                    </p>
                  </div>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <img
                      src={imageData.previewUrl}
                      alt="Yuklangan taom"
                      className="w-full max-h-[360px] object-cover"
                    />
                    <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        Rasm yuklandi — izoh ham qo‘shishingiz mumkin
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 whitespace-nowrap cursor-pointer"
                      >
                        Boshqa rasm
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="optional-note" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Qo‘shimcha izoh (ixtiyoriy)
                  </label>
                  <input
                    id="optional-note"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Masalan: yarim porsiya, yog‘i kamroq..."
                    className={inputCls}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="meal-desc" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nima yedingiz?
                  </label>
                  <textarea
                    id="meal-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Masalan: 1 porsiya to‘y oshi, 2 ta go‘shtli somsa va achchiq-chuchuk salati"
                    className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setDescription(sample)}
                      className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-800 dark:hover:text-teal-300 px-3 py-2 rounded-lg transition-colors cursor-pointer text-left"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isOnline && !isPro && remainingFree === 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  Bugungi bepul {FREE_DAILY_SCAN_LIMIT} ta AI tahlil limiti tugadi.
                </p>
                <button
                  type="button"
                  onClick={onOpenPro}
                  className="min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  TaomAI Pro ochish
                </button>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-start gap-2.5">
                <AlertCircle size={17} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Tahlil qilinmoqda...
                  </>
                ) : !isOnline && mode === 'matn' ? (
                  'Oflayn baza bilan hisoblash'
                ) : isOnline && !isPro && remainingFree === 0 ? (
                  'Pro bilan cheksiz tahlil qilish'
                ) : (
                  'Kaloriyani aniqlash'
                )}
              </button>
              {(imageData || description || result) && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Tozalash"
                  className="min-h-[48px] min-w-[48px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <RotateCcw size={17} />
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {result && mode !== 'qolda' && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5 animate-settle">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                {result.isOffline ? 'Oflayn baza natijasi' : 'AI tahlil natijasi'} · {result.estimatedWeightGrams} g · Foydalilik: {result.healthScore}/10
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {result.mealName}
              </h2>
            </div>

            <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
              <p className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {Math.round(result.calories * servings)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">kkal ({servings}× porsiya)</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Oqsil</p>
              <p className="text-lg font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                {(result.protein * servings).toFixed(1)} g
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Uglevod</p>
              <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {(result.carbs * servings).toFixed(1)} g
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Yog‘</p>
              <p className="text-lg font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                {(result.fat * servings).toFixed(1)} g
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Kletchatka</p>
              <p className="text-lg font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {(result.fiber * servings).toFixed(1)} g
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Porsiya hajmi</span>
            <div className="flex items-center gap-1.5">
              {SERVING_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setServings(opt)}
                  className={`min-h-[38px] min-w-[48px] px-3 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors ${
                    servings === opt
                      ? 'bg-slate-900 dark:bg-teal-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt}×
                </button>
              ))}
            </div>
          </div>

          {result.items.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">Tarkibi</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.items.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="py-2 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 dark:text-slate-100">{item.name}</span>
                      <span className="text-slate-400 dark:text-slate-500 mx-1.5">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{item.portion}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 font-medium shrink-0">
                      {Math.round(item.calories * servings)} kkal
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 leading-relaxed">
            {result.advice}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Check size={17} />
              Kundalikka qo‘shish ({MEAL_TYPE_LABELS[mealType]})
            </button>
            <button
              type="button"
              onClick={handleCopyResult}
              className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {copied ? <Check size={16} className="text-teal-700 dark:text-teal-400" /> : <Copy size={16} />}
              {copied ? 'Nusxa olindi' : 'Ulashish'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
