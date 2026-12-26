import { useEffect, useState } from 'react';
import { BookOpen, Camera, Compass, Home, Moon, Plus, Sun, User } from 'lucide-react';
import type {
  AiMealGuide,
  AppState,
  AppTab,
  FoodCatalogItem,
  MealEntry,
  MealType,
  ThemeMode,
  UserProfile,
} from './types';
import { getOffsetDateISO } from './utils/nutrition';
import { buildInitialState, loadAppState, resetAppState, saveAppState } from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { ScannerView } from './components/ScannerView';
import { GuideView } from './components/GuideView';
import { CatalogView } from './components/CatalogView';
import { ProfileView } from './components/ProfileView';
import { ProModal } from './components/ProModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { CommandPalette } from './components/CommandPalette';
import { EditMealModal } from './components/EditMealModal';

const THEME_STORAGE_KEY = 'taomai_theme';

const NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string }[] = [
  { id: 'bugun', label: 'Bugun', mobileLabel: 'Bugun' },
  { id: 'skaner', label: 'Skaner', mobileLabel: 'Skaner' },
  { id: 'qollanma', label: 'AI qo‘llanma', mobileLabel: 'Qo‘llanma' },
  { id: 'taomlar', label: 'Taomlar', mobileLabel: 'Taomlar' },
  { id: 'profil', label: 'Profil', mobileLabel: 'Profil' },
];

function getInitialTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [activeTab, setActiveTab] = useState<AppTab>('bugun');
  const [selectedDate, setSelectedDate] = useState<string>(() => getOffsetDateISO(0));
  const [targetMealType, setTargetMealType] = useState<MealType>('tushlik');
  const [proModalOpen, setProModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const todayISO = getOffsetDateISO(0);
  const scansUsedToday = state.scanCountsByDate[todayISO] ?? 0;

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Desktop keyboard shortcuts: Ctrl/Cmd+K for quick command palette, 1-5 to switch tabs, Esc to close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setEditingMeal(null);
        setProModalOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || commandOpen || editingMeal || proModalOpen) {
        return;
      }
      const map: Record<string, AppTab> = {
        '1': 'bugun',
        '2': 'skaner',
        '3': 'qollanma',
        '4': 'taomlar',
        '5': 'profil',
      };
      const tab = map[e.key];
      if (tab) {
        setActiveTab(tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen, editingMeal, proModalOpen]);

  function showToast(message: string) {
    setToast(message);
  }

  function handleSaveMeal(entry: MealEntry) {
    setState((prev) => ({
      ...prev,
      meals: [entry, ...prev.meals],
    }));
    setActiveTab('bugun');
    setSelectedDate(entry.date);
    showToast(`«${entry.name}» kundalikka qo‘shildi`);
  }

  function handleDeleteMeal(id: string) {
    setState((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
    showToast('Yozuv o‘chirildi');
  }

  function handleUpdateServings(id: string, delta: number) {
    setState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => {
        if (m.id !== id) return m;
        const nextServings = Math.max(0.5, Math.min(10, Math.round((m.servings + delta) * 2) / 2));
        return { ...m, servings: nextServings };
      }),
    }));
  }

  function handleUpdateMeal(updated: MealEntry) {
    setState((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => (m.id === updated.id ? updated : m)),
    }));
    showToast('Taom yangilandi');
  }

  function handleAdjustWater(date: string, deltaMl: number) {
    setState((prev) => {
      const current = prev.extrasByDate[date] ?? { waterMl: 0, burnedCalories: 0 };
      const nextWater = Math.max(0, Math.min(8000, current.waterMl + deltaMl));
      return {
        ...prev,
        extrasByDate: {
          ...prev.extrasByDate,
          [date]: { ...current, waterMl: nextWater },
        },
      };
    });
  }

  function handleSetWater(date: string, waterMl: number) {
    setState((prev) => {
      const current = prev.extrasByDate[date] ?? { waterMl: 0, burnedCalories: 0 };
      const nextWater = Math.max(0, Math.min(8000, waterMl));
      return {
        ...prev,
        extrasByDate: {
          ...prev.extrasByDate,
          [date]: { ...current, waterMl: nextWater },
        },
      };
    });
  }

  function handleAdjustBurned(date: string, deltaKcal: number) {
    setState((prev) => {
      const current = prev.extrasByDate[date] ?? { waterMl: 0, burnedCalories: 0 };
      const nextBurned = Math.max(0, Math.min(4000, current.burnedCalories + deltaKcal));
      return {
        ...prev,
        extrasByDate: {
          ...prev.extrasByDate,
          [date]: { ...current, burnedCalories: nextBurned },
        },
      };
    });
  }

  function handleAddCustomFood(item: FoodCatalogItem) {
    setState((prev) => ({
      ...prev,
      customFoods: [item, ...prev.customFoods],
    }));
    showToast(`«${item.name}» bazaga saqlandi`);
  }

  function handleDeleteCustomFood(id: string) {
    setState((prev) => ({
      ...prev,
      customFoods: prev.customFoods.filter((f) => f.id !== id),
    }));
  }

  function handleSaveProfile(next: UserProfile) {
    setState((prev) => ({
      ...prev,
      profile: next,
    }));
    showToast('Profil va kunlik maqsad yangilandi');
  }

  function handleSaveGuide(guide: AiMealGuide) {
    setState((prev) => ({
      ...prev,
      savedGuide: guide,
    }));
    showToast('AI qo‘llanma tayyorlandi');
  }

  function handleApplyGuideTargets(targets: {
    weightKg: number;
    targetWeightKg: number;
    dailyCalories: number;
    dailyProtein: number;
    dailyCarbs: number;
    dailyFat: number;
    goal: UserProfile['goal'];
  }) {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...targets,
      },
    }));
    showToast('Qo‘llanma me’yorlari kundalikka qo‘llandi');
  }

  function handleAddWeightLog(weightKg: number) {
    const today = getOffsetDateISO(0);
    setState((prev) => {
      const filtered = prev.weightLogs.filter((l) => l.date !== today);
      return {
        ...prev,
        profile: { ...prev.profile, weightKg },
        weightLogs: [...filtered, { id: `w-${Date.now()}`, date: today, weightKg }],
      };
    });
    showToast(`Vazn saqlandi: ${weightKg} kg`);
  }

  function handleScanComplete() {
    const today = getOffsetDateISO(0);
    setState((prev) => ({
      ...prev,
      scanCountsByDate: {
        ...prev.scanCountsByDate,
        [today]: (prev.scanCountsByDate[today] ?? 0) + 1,
      },
    }));
  }

  function handleTogglePro(next: boolean) {
    setState((prev) => ({ ...prev, isPro: next }));
    showToast(next ? 'TaomAI Pro sinov rejimi yoqildi' : 'Bepul rejimga qaytildi');
  }

  function handleExportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `taomai-zaxira-${getOffsetDateISO(0)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Zaxira fayl yuklab olindi');
  }

  function handleExportCsv() {
    const header = ['Sana', 'Vaqt', 'Mahal', 'Taom', 'Porsiya', 'Soni', 'Kaloriya (kkal)', 'Oqsil (g)', 'Uglevod (g)', 'Yog (g)'];
    const rows = state.meals.map((m) => [
      m.date,
      m.time,
      m.mealType,
      `"${m.name.replace(/"/g, '""')}"`,
      `"${m.portionLabel.replace(/"/g, '""')}"`,
      m.servings,
      Math.round(m.calories * m.servings),
      (m.protein * m.servings).toFixed(1),
      (m.carbs * m.servings).toFixed(1),
      (m.fat * m.servings).toFixed(1),
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `taomai-hisobot-${getOffsetDateISO(0)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Excel (CSV) hisobot yuklab olindi');
  }

  function handleToggleFavorite(id: string) {
    setState((prev) => {
      const exists = prev.favoriteFoodIds.includes(id);
      return {
        ...prev,
        favoriteFoodIds: exists
          ? prev.favoriteFoodIds.filter((fid) => fid !== id)
          : [id, ...prev.favoriteFoodIds],
      };
    });
  }

  function handleImportData(imported: Partial<AppState>) {
    setState((prev) => ({
      profile: imported.profile ? { ...prev.profile, ...imported.profile } : prev.profile,
      meals: Array.isArray(imported.meals) ? imported.meals : prev.meals,
      extrasByDate: imported.extrasByDate || prev.extrasByDate,
      customFoods: Array.isArray(imported.customFoods) ? imported.customFoods : prev.customFoods,
      weightLogs: Array.isArray(imported.weightLogs) ? imported.weightLogs : prev.weightLogs,
      isPro: typeof imported.isPro === 'boolean' ? imported.isPro : prev.isPro,
      scanCountsByDate: imported.scanCountsByDate || prev.scanCountsByDate,
      savedGuide: imported.savedGuide !== undefined ? imported.savedGuide : prev.savedGuide,
      shoppingList: Array.isArray(imported.shoppingList) ? imported.shoppingList : prev.shoppingList,
      favoriteFoodIds: Array.isArray(imported.favoriteFoodIds) ? imported.favoriteFoodIds : prev.favoriteFoodIds,
    }));
    showToast('Zaxira ma’lumotlar tiklandi');
  }

  function handleCopyPreviousDay(targetDate: string) {
    const [y, m, d] = targetDate.split('-').map(Number);
    const prevDateObj = new Date(y, m - 1, d - 1, 12, 0, 0);
    const prevISO = `${prevDateObj.getFullYear()}-${String(prevDateObj.getMonth() + 1).padStart(2, '0')}-${String(prevDateObj.getDate()).padStart(2, '0')}`;
    const prevMeals = state.meals.filter((meal) => meal.date === prevISO);
    if (prevMeals.length === 0) {
      showToast('Oldingi kunda ovqat yozuvi topilmadi');
      return;
    }
    const clones: MealEntry[] = prevMeals.map((meal, idx) => ({
      ...meal,
      id: `copy-${Date.now()}-${idx}`,
      date: targetDate,
    }));
    setState((prev) => ({
      ...prev,
      meals: [...clones, ...prev.meals],
    }));
    showToast(`${clones.length} ta taom nusxalandi`);
  }

  function handleAddShoppingItems(names: string[]) {
    setState((prev) => {
      const existing = new Set(prev.shoppingList.map((i) => i.name.toLowerCase()));
      const additions = names
        .map((n) => n.trim())
        .filter((n) => n && !existing.has(n.toLowerCase()))
        .map((name, idx) => ({
          id: `shop-${Date.now()}-${idx}`,
          name,
          checked: false,
        }));
      if (additions.length === 0) return prev;
      return {
        ...prev,
        shoppingList: [...additions, ...prev.shoppingList],
      };
    });
    showToast('Xarid ro‘yxatiga qo‘shildi');
  }

  function handleToggleShoppingItem(id: string) {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  }

  function handleRemoveShoppingItem(id: string) {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => item.id !== id),
    }));
  }

  function handleClearCheckedShopping() {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => !item.checked),
    }));
    showToast('Olingan mahsulotlar tozalandi');
  }

  function handleResetAll() {
    resetAppState();
    setState(buildInitialState());
    setSelectedDate(getOffsetDateISO(0));
    setActiveTab('bugun');
    showToast('Ma’lumotlar tozalandi');
  }

  function openScanner(mealType?: MealType) {
    if (mealType) setTargetMealType(mealType);
    setActiveTab('skaner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openCatalog(mealType?: MealType) {
    if (mealType) setTargetMealType(mealType);
    setActiveTab('taomlar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openGuide() {
    setActiveTab('qollanma');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderNavIcon(id: AppTab, active: boolean) {
    const cls = active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400';
    switch (id) {
      case 'bugun':
        return <Home size={20} strokeWidth={active ? 2.3 : 1.8} className={cls} />;
      case 'skaner':
        return <Camera size={20} strokeWidth={active ? 2.3 : 1.8} className={cls} />;
      case 'qollanma':
        return <Compass size={20} strokeWidth={active ? 2.3 : 1.8} className={cls} />;
      case 'taomlar':
        return <BookOpen size={20} strokeWidth={active ? 2.3 : 1.8} className={cls} />;
      case 'profil':
        return <User size={20} strokeWidth={active ? 2.3 : 1.8} className={cls} />;
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('bugun')}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            TaomAI
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Asosiy menyu">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-teal-800 dark:text-teal-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[21px] h-0.5 bg-teal-700 dark:bg-teal-400" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Yorug‘ rejimga o‘tish' : 'Qorong‘i rejimga o‘tish'}
              title={theme === 'dark' ? 'Yorug‘ (Light) tema' : 'Qorong‘i (Dark) tema'}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => openScanner()}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Taom qo‘shish</span>
              <span className="sm:hidden">Qo‘shish</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'bugun' && (
          <DashboardView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            profile={state.profile}
            meals={state.meals}
            extrasByDate={state.extrasByDate}
            isPro={state.isPro}
            scansUsedToday={scansUsedToday}
            onDeleteMeal={handleDeleteMeal}
            onEditMeal={setEditingMeal}
            onUpdateServings={handleUpdateServings}
            onAdjustWater={handleAdjustWater}
            onSetWater={handleSetWater}
            onAdjustBurned={handleAdjustBurned}
            onOpenScanner={openScanner}
            onOpenCatalog={openCatalog}
            onOpenGuide={openGuide}
            onOpenPro={() => setProModalOpen(true)}
            onOpenSearch={() => setCommandOpen(true)}
            onCopyPreviousDay={handleCopyPreviousDay}
          />
        )}

        {activeTab === 'skaner' && (
          <ScannerView
            selectedDate={selectedDate}
            initialMealType={targetMealType}
            customFoods={state.customFoods}
            isPro={state.isPro}
            scansUsedToday={scansUsedToday}
            onScanComplete={handleScanComplete}
            onOpenPro={() => setProModalOpen(true)}
            onSaveMeal={handleSaveMeal}
          />
        )}

        {activeTab === 'qollanma' && (
          <GuideView
            selectedDate={selectedDate}
            profile={state.profile}
            savedGuide={state.savedGuide}
            shoppingList={state.shoppingList}
            onSaveGuide={handleSaveGuide}
            onLogMeal={handleSaveMeal}
            onApplyTargets={handleApplyGuideTargets}
            onAddShoppingItems={handleAddShoppingItems}
            onToggleShoppingItem={handleToggleShoppingItem}
            onRemoveShoppingItem={handleRemoveShoppingItem}
            onClearCheckedShopping={handleClearCheckedShopping}
          />
        )}

        {activeTab === 'taomlar' && (
          <CatalogView
            selectedDate={selectedDate}
            initialMealType={targetMealType}
            customFoods={state.customFoods}
            favoriteFoodIds={state.favoriteFoodIds}
            onAddMeal={handleSaveMeal}
            onAddCustomFood={handleAddCustomFood}
            onDeleteCustomFood={handleDeleteCustomFood}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'profil' && (
          <ProfileView
            profile={state.profile}
            weightLogs={state.weightLogs}
            isPro={state.isPro}
            scansUsedToday={scansUsedToday}
            theme={theme}
            onChangeTheme={setTheme}
            onOpenPro={() => setProModalOpen(true)}
            onSaveProfile={handleSaveProfile}
            onAddWeightLog={handleAddWeightLog}
            onExportData={handleExportData}
            onExportCsv={handleExportCsv}
            onImportData={handleImportData}
            onOpenGuide={openGuide}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      <ProModal
        isOpen={proModalOpen}
        isPro={state.isPro}
        onClose={() => setProModalOpen(false)}
        onTogglePro={handleTogglePro}
      />

      <CommandPalette
        isOpen={commandOpen}
        selectedDate={selectedDate}
        targetMealType={targetMealType}
        theme={theme}
        customFoods={state.customFoods}
        onClose={() => setCommandOpen(false)}
        onNavigate={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAddMeal={handleSaveMeal}
        onAdjustWater={handleAdjustWater}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {editingMeal && (
        <EditMealModal
          key={editingMeal.id}
          meal={editingMeal}
          onClose={() => setEditingMeal(null)}
          onSave={handleUpdateMeal}
        />
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-medium shadow-lg whitespace-nowrap animate-settle"
        >
          {toast}
        </div>
      )}

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe"
        aria-label="Mobil menyu"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                {renderNavIcon(item.id, active)}
                <span
                  className={`text-[10px] font-medium whitespace-nowrap ${
                    active ? 'text-teal-800 dark:text-teal-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
