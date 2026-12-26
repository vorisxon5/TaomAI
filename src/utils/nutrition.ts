import type { ActivityLevel, Gender, GoalMode, MealEntry, UserProfile } from '../types';

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; desc: string; factor: number }> = {
  kam: {
    label: 'Kam harakat',
    desc: 'Ofis ishi, sport kam',
    factor: 1.2,
  },
  ortacha: {
    label: 'O‘rtacha',
    desc: 'Haftasiga 2–3 marta mashq',
    factor: 1.375,
  },
  faol: {
    label: 'Faol',
    desc: 'Haftasiga 4–5 marta mashq',
    factor: 1.55,
  },
  juda_faol: {
    label: 'Juda faol',
    desc: 'Har kuni sport yoki jismoniy mehnat',
    factor: 1.725,
  },
};

export const GOAL_LABELS: Record<GoalMode, { label: string; desc: string; delta: number }> = {
  ozish: {
    label: 'Vazn tashlash',
    desc: 'Kuniga -450 kkal defitsit',
    delta: -450,
  },
  saqlash: {
    label: 'Vaznni saqlash',
    desc: 'Barqaror quvvat balansi',
    delta: 0,
  },
  massa: {
    label: 'Massa yig‘ish',
    desc: 'Kuniga +350 kkal ortiqcha',
    delta: 350,
  },
};

export function calculateNutritionTargets(params: {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: GoalMode;
}): Pick<UserProfile, 'dailyCalories' | 'dailyProtein' | 'dailyCarbs' | 'dailyFat' | 'dailyWaterMl'> {
  const { gender, age, heightCm, weightKg, activity, goal } = params;
  const safeAge = Math.min(100, Math.max(12, age));
  const safeHeight = Math.min(240, Math.max(120, heightCm));
  const safeWeight = Math.min(250, Math.max(30, weightKg));

  const bmr =
    gender === 'erkak'
      ? 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + 5
      : 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge - 161;

  const tdee = bmr * ACTIVITY_LABELS[activity].factor;
  const targetCalories = Math.max(1250, Math.round((tdee + GOAL_LABELS[goal].delta) / 10) * 10);

  const proteinFactor = goal === 'massa' ? 2.0 : goal === 'ozish' ? 1.8 : 1.6;
  const dailyProtein = Math.round(safeWeight * proteinFactor);
  const dailyFat = Math.round((targetCalories * 0.27) / 9);
  const carbsCalories = Math.max(200, targetCalories - dailyProtein * 4 - dailyFat * 9);
  const dailyCarbs = Math.round(carbsCalories / 4);
  const dailyWaterMl = Math.min(4500, Math.max(1750, Math.round((safeWeight * 32) / 250) * 250));

  return {
    dailyCalories: targetCalories,
    dailyProtein,
    dailyCarbs,
    dailyFat,
    dailyWaterMl,
  };
}

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateISO(daysOffset: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysOffset);
  return formatDateISO(date);
}

const WEEKDAYS_SHORT = ['Yak', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const MONTHS_SHORT = [
  'yan', 'fev', 'mar', 'apr', 'may', 'iyn',
  'iyl', 'avg', 'sen', 'okt', 'noy', 'dek',
];

export function formatUzbekDayShort(dateIso: string): { weekday: string; day: string; month: string } {
  const [y, m, d] = dateIso.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0);
  return {
    weekday: WEEKDAYS_SHORT[date.getDay()] ?? 'Du',
    day: String(d),
    month: MONTHS_SHORT[(m - 1) % 12] ?? '',
  };
}

export function formatUzbekFullDate(dateIso: string): string {
  const today = formatDateISO(new Date());
  const yesterday = getOffsetDateISO(-1);
  const { weekday, day, month } = formatUzbekDayShort(dateIso);
  if (dateIso === today) return `Bugun, ${day}-${month}`;
  if (dateIso === yesterday) return `Kecha, ${day}-${month}`;
  return `${weekday}, ${day}-${month}`;
}

export function sumMealsNutrition(meals: MealEntry[]) {
  return meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + Math.round(meal.calories * meal.servings),
      protein: Math.round((acc.protein + meal.protein * meal.servings) * 10) / 10,
      carbs: Math.round((acc.carbs + meal.carbs * meal.servings) * 10) / 10,
      fat: Math.round((acc.fat + meal.fat * meal.servings) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function calculateBMI(weightKg: number, heightCm: number): {
  value: number;
  label: string;
  tone: 'info' | 'good' | 'warn' | 'alert';
} {
  const hMeters = Math.max(1.2, Math.min(2.4, heightCm / 100));
  const value = Math.round((weightKg / (hMeters * hMeters)) * 10) / 10;
  if (value < 18.5) return { value, label: 'Vazn yetishmaydi', tone: 'info' };
  if (value < 25) return { value, label: 'Me’yorida', tone: 'good' };
  if (value < 30) return { value, label: 'Ortiqcha vazn', tone: 'warn' };
  return { value, label: 'Semizlik darajasi', tone: 'alert' };
}

export function getHealthyWeightRange(heightCm: number): { min: number; max: number } {
  const hMeters = Math.max(1.2, Math.min(2.4, heightCm / 100));
  return {
    min: Math.round(18.5 * hMeters * hMeters),
    max: Math.round(24.9 * hMeters * hMeters),
  };
}

export function calculateLoggingStreak(meals: MealEntry[]): number {
  const loggedDates = new Set(meals.map((m) => m.date));
  let streak = 0;
  // Allow streak to stay alive if today has no meal yet but yesterday does
  const startOffset = loggedDates.has(getOffsetDateISO(0)) ? 0 : -1;
  for (let i = startOffset; i >= -365; i -= 1) {
    if (loggedDates.has(getOffsetDateISO(i))) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}
