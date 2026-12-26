export type MealType = 'nonushta' | 'tushlik' | 'kechki' | 'tamaddi';

export type FoodCategory = 'barchasi' | 'milliy' | 'nonushta' | 'yengil' | 'protein';

export type AppTab = 'bugun' | 'skaner' | 'qollanma' | 'taomlar' | 'profil';

export type ThemeMode = 'light' | 'dark';

export type Gender = 'erkak' | 'ayol';

export type ActivityLevel = 'kam' | 'ortacha' | 'faol' | 'juda_faol';

export type GoalMode = 'ozish' | 'saqlash' | 'massa';

export interface AnalyzedItem {
  name: string;
  portion: string;
  calories: number;
}

export interface MealAnalysisResult {
  mealName: string;
  estimatedWeightGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  healthScore: number;
  items: AnalyzedItem[];
  advice: string;
  isOffline?: boolean;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mealType: MealType;
  name: string;
  portionLabel: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  imageUrl?: string;
  source: 'ai' | 'katalog' | 'qolda';
  healthScore?: number;
  advice?: string;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  category: Exclude<FoodCategory, 'barchasi'>;
  portionLabel: string;
  weightGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  imageUrl?: string;
  isCustom?: boolean;
}

export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  goal: GoalMode;
  dailyCalories: number;
  dailyProtein: number;
  dailyCarbs: number;
  dailyFat: number;
  dailyWaterMl: number;
}

export interface WeightLogEntry {
  id: string;
  date: string;
  weightKg: number;
}

export interface DailyExtras {
  waterMl: number;
  burnedCalories: number;
}

export interface AiGuideMeal {
  mealType: string;
  title: string;
  portion: string;
  calories: number;
  reason: string;
}

export interface AiMealGuide {
  goalTitle: string;
  goalDirection: 'ozish' | 'semirish' | 'saqlash';
  dailyCalories: number;
  dailyProtein: number;
  dailyCarbs: number;
  dailyFat: number;
  estimatedWeeks: string;
  summary: string;
  meals: AiGuideMeal[];
  recommendedFoods: string[];
  limitFoods: string[];
  tips: string[];
  currentWeightKg: number;
  targetWeightKg: number;
  createdAt: string;
  isOffline?: boolean;
}

export interface ShoppingItem {
  id: string;
  name: string;
  checked: boolean;
}

export interface AppState {
  profile: UserProfile;
  meals: MealEntry[];
  extrasByDate: Record<string, DailyExtras>;
  customFoods: FoodCatalogItem[];
  weightLogs: WeightLogEntry[];
  isPro: boolean;
  scanCountsByDate: Record<string, number>;
  savedGuide?: AiMealGuide | null;
  shoppingList: ShoppingItem[];
  favoriteFoodIds: string[];
}
