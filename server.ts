import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MEAL_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    mealName: {
      type: 'string',
      description: 'Short, natural Uzbek name of the dish or meal.',
    },
    estimatedWeightGrams: {
      type: 'integer',
      description: 'Total estimated serving weight in grams.',
    },
    calories: {
      type: 'integer',
      description: 'Total estimated calories in kcal.',
    },
    protein: {
      type: 'number',
      description: 'Total estimated protein in grams.',
    },
    carbs: {
      type: 'number',
      description: 'Total estimated carbohydrates in grams.',
    },
    fat: {
      type: 'number',
      description: 'Total estimated fat in grams.',
    },
    fiber: {
      type: 'number',
      description: 'Total estimated dietary fiber in grams.',
    },
    healthScore: {
      type: 'integer',
      description: 'Nutrition balance rating from 1 (least balanced) to 10 (most balanced).',
    },
    items: {
      type: 'array',
      description: 'Breakdown of individual food items detected in the meal.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          calories: { type: 'integer' },
        },
        required: ['name', 'portion', 'calories'],
      },
    },
    advice: {
      type: 'string',
      description: 'One concise, practical, encouraging nutrition tip in Uzbek (Latin script).',
    },
  },
  required: [
    'mealName',
    'estimatedWeightGrams',
    'calories',
    'protein',
    'carbs',
    'fat',
    'fiber',
    'healthScore',
    'items',
    'advice',
  ],
};

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/analyze-meal', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY sozlanmagan. Iltimos, Settings > Secrets bo‘limida API kalitni tekshiring.',
        });
      }

      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 600) : '';
      const imageBase64 =
        typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      const mimeType =
        typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';

      if (!description && !imageBase64) {
        return res.status(400).json({
          error: 'Taom rasmini yuklang yoki nomini va porsiyasini kiriting.',
        });
      }

      const inputBlocks: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (imageBase64) {
        if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
          return res.status(400).json({
            error: 'Faqat JPG, PNG, WEBP yoki HEIC rasm formatlari qo‘llab-quvvatlanadi.',
          });
        }
        const cleanedBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
        if (cleanedBase64.length > 7_500_000) {
          return res.status(400).json({
            error: 'Rasm hajmi juda katta. Iltimos, 5 MB dan kichikroq rasm yuklang.',
          });
        }
        inputBlocks.push({
          type: 'image',
          mime_type: mimeType,
          data: cleanedBase64,
        });
      }

      const promptLines = [
        'Analyze this meal carefully and estimate realistic nutrition values (calories, protein, carbs, fat, fiber, weight in grams).',
        'Pay special attention to Uzbek and Central Asian dishes (palov/osh, somsa, manti, lag‘mon, shashlik, mastava, norin, qozon kabob, tandir non, achchiq-chuchuk, etc.) as well as international meals.',
      ];

      if (description) {
        promptLines.push(`User description / portion note: "${description}"`);
      } else {
        promptLines.push('Identify the dish and portion size directly from the photo.');
      }

      promptLines.push('Return all text fields in natural Uzbek (Latin script).');

      inputBlocks.push({
        type: 'text',
        text: promptLines.join('\n'),
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are an accurate nutritionist specializing in Uzbek, Central Asian, and global cuisine. Estimate realistic kcal and macronutrients for typical restaurant/home portions. Respond strictly matching the JSON schema in natural Uzbek (Latin script). Keep advice under 2 sentences.',
        input: inputBlocks,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MEAL_ANALYSIS_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Tahlil natijasi bo‘sh qaytdi. Iltimos, qayta urinib ko‘ring.',
        });
      }

      const parsed = JSON.parse(rawText);

      const safeResult = {
        mealName: String(parsed.mealName || 'Noma’lum taom').slice(0, 100),
        estimatedWeightGrams: Math.max(10, Math.round(Number(parsed.estimatedWeightGrams) || 250)),
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        protein: Math.max(0, Math.round((Number(parsed.protein) || 0) * 10) / 10),
        carbs: Math.max(0, Math.round((Number(parsed.carbs) || 0) * 10) / 10),
        fat: Math.max(0, Math.round((Number(parsed.fat) || 0) * 10) / 10),
        fiber: Math.max(0, Math.round((Number(parsed.fiber) || 0) * 10) / 10),
        healthScore: Math.min(10, Math.max(1, Math.round(Number(parsed.healthScore) || 6))),
        items: Array.isArray(parsed.items)
          ? parsed.items.slice(0, 10).map((item: { name?: unknown; portion?: unknown; calories?: unknown }) => ({
              name: String(item?.name || 'Mahsulot').slice(0, 60),
              portion: String(item?.portion || '1 porsiya').slice(0, 40),
              calories: Math.max(0, Math.round(Number(item?.calories) || 0)),
            }))
          : [],
        advice: String(parsed.advice || 'Muvozanatli ovqatlanish va yetarli suv ichishni unutmang.').slice(0, 260),
      };

      return res.json(safeResult);
    } catch (err) {
      console.error('Meal analysis error:', err);
      const message = err instanceof Error ? err.message : '';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        return res.status(403).json({
          error: 'API kalit bilan bog‘liq xatolik. Iltimos, Settings > Secrets bo‘limida kalitni tekshiring.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error: 'So‘rovlar limiti vaqtincha tugadi. Birozdan so‘ng qayta urinib ko‘ring.',
        });
      }
      return res.status(500).json({
        error: 'Taomni tahlil qilishda xatolik yuz berdi. Qayta urinib ko‘ring.',
      });
    }
  });

  const MEAL_GUIDE_SCHEMA = {
    type: 'object',
    properties: {
      goalTitle: { type: 'string' },
      goalDirection: { type: 'string', enum: ['ozish', 'semirish', 'saqlash'] },
      dailyCalories: { type: 'integer' },
      dailyProtein: { type: 'integer' },
      dailyCarbs: { type: 'integer' },
      dailyFat: { type: 'integer' },
      estimatedWeeks: { type: 'string' },
      summary: { type: 'string' },
      meals: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            mealType: { type: 'string' },
            title: { type: 'string' },
            portion: { type: 'string' },
            calories: { type: 'integer' },
            reason: { type: 'string' },
          },
          required: ['mealType', 'title', 'portion', 'calories', 'reason'],
        },
      },
      recommendedFoods: {
        type: 'array',
        items: { type: 'string' },
      },
      limitFoods: {
        type: 'array',
        items: { type: 'string' },
      },
      tips: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: [
      'goalTitle',
      'goalDirection',
      'dailyCalories',
      'dailyProtein',
      'dailyCarbs',
      'dailyFat',
      'estimatedWeeks',
      'summary',
      'meals',
      'recommendedFoods',
      'limitFoods',
      'tips',
    ],
  };

  app.post('/api/ai-guide', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY sozlanmagan. Iltimos, Settings > Secrets bo‘limida API kalitni tekshiring.',
        });
      }

      const currentWeight = Number(req.body?.currentWeightKg);
      const targetWeight = Number(req.body?.targetWeightKg);
      const heightCm = Number(req.body?.heightCm) || 170;
      const age = Number(req.body?.age) || 25;
      const gender = req.body?.gender === 'ayol' ? 'ayol' : 'erkak';
      const preference =
        typeof req.body?.preference === 'string' ? req.body.preference.trim().slice(0, 400) : '';

      if (
        !Number.isFinite(currentWeight) ||
        !Number.isFinite(targetWeight) ||
        currentWeight < 30 ||
        currentWeight > 250 ||
        targetWeight < 30 ||
        targetWeight > 250
      ) {
        return res.status(400).json({
          error: 'Iltimos, hozirgi va maqsad vaznni 30–250 kg oralig‘ida kiriting.',
        });
      }

      const diff = Math.round((targetWeight - currentWeight) * 10) / 10;
      const direction = diff < -0.2 ? 'ozish' : diff > 0.2 ? 'semirish' : 'saqlash';

      const prompt = [
        `User profile: gender=${gender}, age=${age}, height=${heightCm} cm.`,
        `Current weight: ${currentWeight} kg. Target weight: ${targetWeight} kg. Difference: ${diff > 0 ? `+${diff}` : diff} kg.`,
        `Goal direction: ${direction === 'ozish' ? 'weight loss (ozish)' : direction === 'semirish' ? 'healthy weight gain (vazn yig‘ish / semirish)' : 'maintenance (vaznni saqlash)'}.`,
        preference ? `User food preferences / notes: "${preference}"` : '',
        'Create a practical, realistic, safe Uzbek-friendly daily meal plan explaining exactly what to eat for Nonushta, Tushlik, Tamaddi, and Kechki ovqat.',
        'Include familiar local foods available in Uzbekistan (tuxum, tvorog, suli, grechka, tovuq, mol go‘shti, baliq, qatiq, sabzavotlar, mevalar, yong‘oq, non/guruch in appropriate portions, palov/mastava/sho‘rva when realistic).',
        'Calculate safe calorie deficit or surplus (never recommend unsafe starvation diets below 1200 kcal).',
        'Give 5–6 recommendedFoods, 4–5 limitFoods, and 3–4 short practical tips.',
        'Write all text strictly in natural Uzbek (Latin script).',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a careful, practical nutritionist familiar with Uzbek and Central Asian everyday diets. Return strictly valid JSON matching the schema in natural Uzbek (Latin script). Give concrete foods and portion sizes (grams/pieces/bowls). Keep explanations concise and actionable.',
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MEAL_GUIDE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Qo‘llanma bo‘sh qaytdi. Iltimos, qayta urinib ko‘ring.',
        });
      }

      const parsed = JSON.parse(rawText);
      const safeGuide = {
        goalTitle: String(parsed.goalTitle || `${currentWeight} kg → ${targetWeight} kg`).slice(0, 120),
        goalDirection: direction,
        dailyCalories: Math.max(1200, Math.round(Number(parsed.dailyCalories) || 1800)),
        dailyProtein: Math.max(30, Math.round(Number(parsed.dailyProtein) || 90)),
        dailyCarbs: Math.max(50, Math.round(Number(parsed.dailyCarbs) || 180)),
        dailyFat: Math.max(25, Math.round(Number(parsed.dailyFat) || 55)),
        estimatedWeeks: String(parsed.estimatedWeeks || '4–8 hafta').slice(0, 60),
        summary: String(parsed.summary || '').slice(0, 360),
        meals: Array.isArray(parsed.meals)
          ? parsed.meals.slice(0, 6).map((m: { mealType?: unknown; title?: unknown; portion?: unknown; calories?: unknown; reason?: unknown }) => ({
              mealType: String(m?.mealType || 'Taom').slice(0, 40),
              title: String(m?.title || '').slice(0, 120),
              portion: String(m?.portion || '').slice(0, 80),
              calories: Math.max(0, Math.round(Number(m?.calories) || 0)),
              reason: String(m?.reason || '').slice(0, 200),
            }))
          : [],
        recommendedFoods: Array.isArray(parsed.recommendedFoods)
          ? parsed.recommendedFoods.slice(0, 8).map((x: unknown) => String(x).slice(0, 100))
          : [],
        limitFoods: Array.isArray(parsed.limitFoods)
          ? parsed.limitFoods.slice(0, 8).map((x: unknown) => String(x).slice(0, 100))
          : [],
        tips: Array.isArray(parsed.tips)
          ? parsed.tips.slice(0, 6).map((x: unknown) => String(x).slice(0, 200))
          : [],
      };

      return res.json(safeGuide);
    } catch (err) {
      console.error('AI guide error:', err);
      const message = err instanceof Error ? err.message : '';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        return res.status(403).json({
          error: 'API kalit bilan bog‘liq xatolik. Iltimos, Settings > Secrets bo‘limida kalitni tekshiring.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error: 'So‘rovlar limiti vaqtincha tugadi. Birozdan so‘ng qayta urinib ko‘ring.',
        });
      }
      return res.status(500).json({
        error: 'Qo‘llanma tuzishda xatolik yuz berdi. Qayta urinib ko‘ring.',
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaomAI server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
