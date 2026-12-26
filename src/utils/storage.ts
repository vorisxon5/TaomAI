import type { AppState, UserProfile } from '../types';
import { FOOD_IMAGES } from '../data/foods';
import { calculateNutritionTargets, getOffsetDateISO } from './nutrition';

const STORAGE_KEY = 'taomai_state_v2';

export function buildDefaultProfile(): UserProfile {
  const base = {
    name: 'Foydalanuvchi',
    gender: 'erkak' as const,
    age: 26,
    heightCm: 176,
    weightKg: 76,
    targetWeightKg: 72,
    activity: 'ortacha' as const,
    goal: 'ozish' as const,
  };
  return {
    ...base,
    ...calculateNutritionTargets(base),
  };
}

export function buildInitialState(): AppState {
  const today = getOffsetDateISO(0);
  const d1 = getOffsetDateISO(-1);
  const d2 = getOffsetDateISO(-2);
  const d3 = getOffsetDateISO(-3);
  const d4 = getOffsetDateISO(-4);
  const d5 = getOffsetDateISO(-5);
  const d6 = getOffsetDateISO(-6);

  return {
    profile: buildDefaultProfile(),
    isPro: false,
    scanCountsByDate: {},
    meals: [
      {
        id: 'seed-today-1',
        date: today,
        time: '08:20',
        mealType: 'nonushta',
        name: 'Tuxum va avokado tosti',
        portionLabel: '1 likopcha (240 g)',
        servings: 1,
        calories: 390,
        protein: 18,
        carbs: 28,
        fat: 23,
        fiber: 7.2,
        imageUrl: FOOD_IMAGES.healthyBreakfast,
        source: 'katalog',
        healthScore: 9,
      },
      {
        id: 'seed-today-2',
        date: today,
        time: '13:05',
        mealType: 'tushlik',
        name: 'Palov (To‘y oshi)',
        portionLabel: '1 porsiya (350 g)',
        servings: 1,
        calories: 640,
        protein: 24,
        carbs: 72,
        fat: 28,
        fiber: 4.5,
        imageUrl: FOOD_IMAGES.plov,
        source: 'katalog',
        healthScore: 6,
      },
      {
        id: 'seed-d1-1',
        date: d1,
        time: '12:45',
        mealType: 'tushlik',
        name: 'Qovurma lag‘mon',
        portionLabel: '1 kosa (380 g)',
        servings: 1,
        calories: 510,
        protein: 26,
        carbs: 58,
        fat: 19,
        imageUrl: FOOD_IMAGES.lagman,
        source: 'katalog',
      },
      {
        id: 'seed-d1-2',
        date: d1,
        time: '19:15',
        mealType: 'kechki',
        name: 'Tovuq filesi va sabzavotlar',
        portionLabel: '1 porsiya',
        servings: 2,
        calories: 410,
        protein: 42,
        carbs: 38,
        fat: 8.5,
        source: 'katalog',
      },
      {
        id: 'seed-d1-3',
        date: d1,
        time: '08:30',
        mealType: 'nonushta',
        name: 'Tvorog va banan',
        portionLabel: '1 kosa',
        servings: 2,
        calories: 265,
        protein: 22,
        carbs: 26,
        fat: 7.5,
        source: 'katalog',
      },
      {
        id: 'seed-d2-1',
        date: d2,
        time: '13:00',
        mealType: 'tushlik',
        name: 'Palov va achchiq-chuchuk',
        portionLabel: '1 porsiya',
        servings: 1,
        calories: 690,
        protein: 26,
        carbs: 81,
        fat: 28,
        source: 'katalog',
      },
      {
        id: 'seed-d2-2',
        date: d2,
        time: '09:00',
        mealType: 'nonushta',
        name: 'Somsa va ko‘k choy',
        portionLabel: '2 dona',
        servings: 2,
        calories: 320,
        protein: 12,
        carbs: 31,
        fat: 16,
        imageUrl: FOOD_IMAGES.somsa,
        source: 'katalog',
      },
      {
        id: 'seed-d2-3',
        date: d2,
        time: '19:30',
        mealType: 'kechki',
        name: 'Baliq va salat',
        portionLabel: '1 porsiya',
        servings: 2,
        calories: 335,
        protein: 34,
        carbs: 12,
        fat: 16,
        source: 'katalog',
      },
      {
        id: 'seed-d3-1',
        date: d3,
        time: '13:20',
        mealType: 'tushlik',
        name: 'Kunlik ovqatlar jami',
        portionLabel: '3 mahal',
        servings: 1,
        calories: 1840,
        protein: 112,
        carbs: 198,
        fat: 62,
        source: 'qolda',
      },
      {
        id: 'seed-d4-1',
        date: d4,
        time: '13:10',
        mealType: 'tushlik',
        name: 'Kunlik ovqatlar jami',
        portionLabel: '3 mahal',
        servings: 1,
        calories: 2120,
        protein: 120,
        carbs: 235,
        fat: 74,
        source: 'qolda',
      },
      {
        id: 'seed-d5-1',
        date: d5,
        time: '12:55',
        mealType: 'tushlik',
        name: 'Kunlik ovqatlar jami',
        portionLabel: '3 mahal',
        servings: 1,
        calories: 1760,
        protein: 115,
        carbs: 185,
        fat: 58,
        source: 'qolda',
      },
      {
        id: 'seed-d6-1',
        date: d6,
        time: '13:30',
        mealType: 'tushlik',
        name: 'Kunlik ovqatlar jami',
        portionLabel: '3 mahal',
        servings: 1,
        calories: 1940,
        protein: 108,
        carbs: 210,
        fat: 64,
        source: 'qolda',
      },
    ],
    extrasByDate: {
      [today]: { waterMl: 1000, burnedCalories: 180 },
      [d1]: { waterMl: 2250, burnedCalories: 310 },
      [d2]: { waterMl: 1750, burnedCalories: 0 },
    },
    customFoods: [],
    weightLogs: [
      { id: 'w-1', date: d6, weightKg: 77.1 },
      { id: 'w-2', date: d4, weightKg: 76.8 },
      { id: 'w-3', date: d2, weightKg: 76.4 },
      { id: 'w-4', date: today, weightKg: 76.0 },
    ],
    shoppingList: [],
    favoriteFoodIds: ['uz-palov', 'uz-avokado-tuxum', 'uz-tovuq-grechka'],
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.meals)) {
      return buildInitialState();
    }
    return {
      profile: { ...buildDefaultProfile(), ...parsed.profile },
      meals: parsed.meals,
      extrasByDate: parsed.extrasByDate || {},
      customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
      weightLogs: Array.isArray(parsed.weightLogs) ? parsed.weightLogs : [],
      isPro: Boolean(parsed.isPro),
      scanCountsByDate: parsed.scanCountsByDate || {},
      savedGuide: parsed.savedGuide ?? null,
      shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : [],
      favoriteFoodIds: Array.isArray(parsed.favoriteFoodIds) ? parsed.favoriteFoodIds : [],
    };
  } catch {
    return buildInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
