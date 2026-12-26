import type { FoodCatalogItem, MealAnalysisResult } from '../types';
import { UZBEK_FOOD_CATALOG } from '../data/foods';

const KEYWORD_ALIASES: Record<string, string[]> = {
  'uz-palov': ['palov', 'osh', 'to‘y oshi', 'toy oshi', 'plov'],
  'uz-somsa': ['somsa', 'samsa', 'tandir somsa'],
  'uz-lagmon': ['lag‘mon', 'lagmon', 'qovurma lagmon', 'uygur lagmon'],
  'uz-avokado-tuxum': ['avokado', 'tost'],
  'uz-manti': ['manti'],
  'uz-mastava': ['mastava'],
  'uz-shashlik': ['shashlik', 'kabob', 'mol shashlik'],
  'uz-norin': ['norin'],
  'uz-non': ['non', 'patir', 'tandir non', 'lepeshka'],
  'uz-achchiq-chuchuk': ['achchiq-chuchuk', 'achichuk', 'achchiq chuchuk'],
  'uz-tovuq-grechka': ['tovuq filesi', 'tovuq va grechka', 'tovuq grechka'],
  'uz-tvorog': ['tvorog'],
  'uz-suli': ['suli', 'kasha', 'ovsyanka', 'bo‘tqa', 'botqa'],
  'uz-qatiq': ['qatiq', 'kefir', 'ayron'],
  'uz-baliq': ['baliq'],
  'uz-chuchvara': ['chuchvara'],
  'uz-shorva': ['sho‘rva', 'shorva', 'shurva', 'qaynatma'],
  'uz-qozon-kabob': ['qozon kabob', 'qozonkabob', 'kazankabab'],
  'uz-dimlama': ['dimlama', 'dımlama'],
  'uz-xonim': ['xonim'],
  'uz-tuxum-qaynatilgan': ['tuxum', 'qaynatilgan tuxum'],
  'uz-quymoq': ['omlet', 'quymoq', 'qovurilgan tuxum'],
  'uz-guruch': ['guruch'],
  'uz-grechka': ['grechka'],
  'uz-tovuq-shashlik': ['tovuq shashlik', 'tovuq'],
  'uz-moshxorda': ['moshxorda', 'moshxo‘rda', 'mosh'],
  'uz-banan': ['banan'],
  'uz-olma': ['olma'],
  'uz-yongok': ['yong‘oq', 'yongok', 'bodom'],
  'uz-baqlajon': ['salat', 'bodring', 'pomidor'],
};

function parseQuantityForSegment(segment: string, baseUnitName: string): number {
  const lower = segment.toLowerCase();
  if (/yarim|0[.,]5|1\/2/.test(lower)) return 0.5;
  const numMatch = lower.match(/\b(\d+(?:[.,]\d+)?)\s*(ta|dona|porsiya|kosa|likopcha|six|stakan|bo‘lak|bolak|hovuch)?/);
  if (numMatch) {
    const val = Number(numMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val <= 15) {
      // Special case: "2 dona tuxum" matches catalog item whose base portion is already "2 dona"
      if (baseUnitName === 'uz-tuxum-qaynatilgan' && val >= 1) return Math.round((val / 2) * 10) / 10;
      if (baseUnitName === 'uz-manti' && val >= 2 && /dona|ta/.test(numMatch[2] || '')) {
        return Math.round((val / 4) * 10) / 10;
      }
      if (baseUnitName === 'uz-shashlik' && val >= 1 && /six|dona|ta/.test(numMatch[2] || '')) {
        return Math.round((val / 2) * 10) / 10;
      }
      if (baseUnitName === 'uz-tovuq-shashlik' && val >= 1 && /six|dona|ta/.test(numMatch[2] || '')) {
        return Math.round((val / 2) * 10) / 10;
      }
      if (baseUnitName === 'uz-non' && val >= 1 && /bo‘lak|bolak|dona|ta/.test(numMatch[2] || '')) {
        return Math.round((val / 2) * 10) / 10;
      }
      return val;
    }
  }
  return 1;
}

export function analyzeMealOffline(
  description: string,
  customFoods: FoodCatalogItem[] = []
): MealAnalysisResult | null {
  const cleaned = description.trim().toLowerCase();
  if (!cleaned) return null;

  const catalog = [...customFoods, ...UZBEK_FOOD_CATALOG];
  // Split into natural Uzbek clauses ("va", ",", "+", ";")
  const segments = cleaned
    .split(/(?:\s+va\s+|,|\+|;|\n)+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const matched: Array<{ item: FoodCatalogItem; qty: number }> = [];
  const usedIds = new Set<string>();

  for (const seg of segments.length ? segments : [cleaned]) {
    let bestItem: FoodCatalogItem | null = null;
    let bestScore = 0;

    for (const item of catalog) {
      if (usedIds.has(item.id)) continue;
      const aliases = KEYWORD_ALIASES[item.id] ?? [item.name.toLowerCase()];
      for (const alias of aliases) {
        if (seg.includes(alias) && alias.length > bestScore) {
          bestItem = item;
          bestScore = alias.length;
        }
      }
      // Also match first significant word of custom/catalog name
      if (!bestItem && item.isCustom) {
        const lowerName = item.name.toLowerCase();
        if (seg.includes(lowerName) || lowerName.includes(seg)) {
          bestItem = item;
          bestScore = seg.length;
        }
      }
    }

    if (bestItem) {
      usedIds.add(bestItem.id);
      const qty = Math.max(0.25, Math.min(8, parseQuantityForSegment(seg, bestItem.id)));
      matched.push({ item: bestItem, qty });
    }
  }

  if (matched.length === 0) {
    return null;
  }

  const totalCalories = Math.round(matched.reduce((s, m) => s + m.item.calories * m.qty, 0));
  const totalProtein = Math.round(matched.reduce((s, m) => s + m.item.protein * m.qty, 0) * 10) / 10;
  const totalCarbs = Math.round(matched.reduce((s, m) => s + m.item.carbs * m.qty, 0) * 10) / 10;
  const totalFat = Math.round(matched.reduce((s, m) => s + m.item.fat * m.qty, 0) * 10) / 10;
  const totalFiber = Math.round(matched.reduce((s, m) => s + m.item.fiber * m.qty, 0) * 10) / 10;
  const totalWeight = Math.round(matched.reduce((s, m) => s + m.item.weightGrams * m.qty, 0));

  const mealName =
    matched.length === 1
      ? matched[0].item.name
      : matched.map((m) => m.item.name.split(' (')[0]).slice(0, 3).join(' + ');

  const scoreRaw =
    6 +
    (totalProtein >= 20 ? 1.5 : 0) +
    (totalFiber >= 4 ? 1.5 : 0) -
    (totalCalories > 850 ? 1.5 : 0) -
    (totalFat > 35 ? 1 : 0);
  const healthScore = Math.min(10, Math.max(3, Math.round(scoreRaw)));

  return {
    mealName,
    estimatedWeightGrams: totalWeight,
    calories: totalCalories,
    protein: totalProtein,
    carbs: totalCarbs,
    fat: totalFat,
    fiber: totalFiber,
    healthScore,
    items: matched.map(({ item, qty }) => ({
      name: item.name,
      portion: `${qty === 1 ? '' : `${qty}× `}${item.portionLabel}`.trim(),
      calories: Math.round(item.calories * qty),
    })),
    advice:
      'Oflayn baza asosida taxminiy hisoblandi. Internetga ulanganingizda AI orqali yana ham aniqroq tahlil qilishingiz mumkin.',
    isOffline: true,
  };
}
