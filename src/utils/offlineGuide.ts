import type { AiMealGuide, UserProfile } from '../types';
import { getOffsetDateISO } from './nutrition';

export function buildOfflineMealGuide(params: {
  currentWeightKg: number;
  targetWeightKg: number;
  profile: UserProfile;
  preference?: string;
}): AiMealGuide {
  const { currentWeightKg, targetWeightKg, profile, preference = '' } = params;
  const diff = Math.round((targetWeightKg - currentWeightKg) * 10) / 10;
  const direction: AiMealGuide['goalDirection'] =
    diff < -0.2 ? 'ozish' : diff > 0.2 ? 'semirish' : 'saqlash';

  const safeHeight = Math.min(240, Math.max(120, profile.heightCm || 170));
  const safeAge = Math.min(100, Math.max(12, profile.age || 25));
  const bmr =
    profile.gender === 'erkak'
      ? 10 * currentWeightKg + 6.25 * safeHeight - 5 * safeAge + 5
      : 10 * currentWeightKg + 6.25 * safeHeight - 5 * safeAge - 161;

  const tdee = bmr * 1.375;
  const rawCalories =
    direction === 'ozish'
      ? tdee - 420
      : direction === 'semirish'
        ? tdee + 420
        : tdee;
  const dailyCalories = Math.max(1250, Math.round(rawCalories / 25) * 25);

  const proteinFactor = direction === 'semirish' ? 1.9 : direction === 'ozish' ? 1.8 : 1.6;
  const dailyProtein = Math.max(55, Math.round(currentWeightKg * proteinFactor));
  const dailyFat = Math.max(40, Math.round((dailyCalories * 0.27) / 9));
  const dailyCarbs = Math.max(80, Math.round((dailyCalories - dailyProtein * 4 - dailyFat * 9) / 4));

  const absDiff = Math.abs(diff);
  const minWeeks = Math.max(2, Math.round(absDiff / 0.7));
  const maxWeeks = Math.max(minWeeks + 2, Math.round(absDiff / 0.4));
  const estimatedWeeks =
    direction === 'saqlash' ? 'Doimiy muvozanat' : `${minWeeks}–${maxWeeks} hafta`;

  const prefLower = preference.toLowerCase();
  const avoidDairy = /sut|tvorog|qatiq|kefir/.test(prefLower);

  if (direction === 'ozish') {
    return {
      goalTitle: `${currentWeightKg} kg → ${targetWeightKg} kg sog‘lom ozish rejasi`,
      goalDirection: 'ozish',
      dailyCalories,
      dailyProtein,
      dailyCarbs,
      dailyFat,
      estimatedWeeks,
      summary: `Oflayn reja: kuniga ~${dailyCalories} kkal bilan yog‘ massasini kamaytirib, mushak va quvvatni saqlash uchun oqsilga boy hamda sabzavotli taomlarga urg‘u bering.`,
      meals: [
        {
          mealType: 'Nonushta',
          title: avoidDairy
            ? 'Qaynatilgan tuxum, bodring va suli bo‘tqasi'
            : 'Qaynatilgan tuxum, tvorog va ko‘katli sabzavot',
          portion: avoidDairy ? '2 dona tuxum + 1 kichik kosa suli' : '2 dona tuxum + 120 g tvorog',
          calories: Math.round(dailyCalories * 0.25),
          reason: 'Kunni uzoq vaqt to‘q tutadigan oqsil bilan boshlaysiz.',
        },
        {
          mealType: 'Tushlik',
          title: 'Tovuq filesi, grechka va achchiq-chuchuk salati',
          portion: '150 g tovuq + 150 g grechka + 1 likopcha salat',
          calories: Math.round(dailyCalories * 0.35),
          reason: 'Sekin hazm bo‘ladigan uglevod va yengil oqsil beradi.',
        },
        {
          mealType: 'Tamaddi',
          title: avoidDairy
            ? 'Olma va bir hovuch bodom yoki yong‘oq'
            : 'Olma va 1 stakan qatiq (2.5%)',
          portion: avoidDairy ? '1 dona olma + 20 g yong‘oq' : '1 dona olma + 250 ml qatiq',
          calories: Math.round(dailyCalories * 0.14),
          reason: 'Kechqurun haddan tashqari och qolmaslik uchun yengil tamaddi.',
        },
        {
          mealType: 'Kechki ovqat',
          title: 'Pechda pishgan baliq yoki qaynatma sho‘rva (yog‘siz)',
          portion: '160 g baliq + 200 g sabzavotli salat',
          calories: Math.round(dailyCalories * 0.26),
          reason: 'Kechasi oshqozonni qiynamaydi va uyqu sifatini yaxshilaydi.',
        },
      ],
      recommendedFoods: [
        'Tovuq filesi va baliq',
        'Qaynatilgan tuxum',
        'Grechka va suli yormasi',
        'Bodring, pomidor va ko‘katlar',
        avoidDairy ? 'Mosh va yasmiq' : 'Qatiq, kefir va yog‘siz tvorog',
        'Olma va sitrus mevalar',
      ],
      limitFoods: [
        'Shakarli gazlangan ichimliklar va sharbatlar',
        'Qovurilgan yog‘li somsa va fastfud',
        'Oq non va patirning ko‘p miqdori',
        'Shirinliklar va kechki payt og‘ir palov',
        'Mayonezli salatlar',
      ],
      tips: [
        'Har ovqatdan 20 daqiqa oldin bir stakan iliq suv iching.',
        'Palov yeganda porsiyani yarimga qisqartirib, ko‘proq achchiq-chuchuk qo‘shing.',
        'Kuniga kamida 7 000–10 000 qadam piyoda yuring.',
        'Kechki ovqatni uxlashdan 2,5–3 soat oldin tugating.',
      ],
      currentWeightKg,
      targetWeightKg,
      createdAt: getOffsetDateISO(0),
      isOffline: true,
    };
  }

  if (direction === 'semirish') {
    return {
      goalTitle: `${currentWeightKg} kg → ${targetWeightKg} kg sog‘lom vazn yig‘ish rejasi`,
      goalDirection: 'semirish',
      dailyCalories,
      dailyProtein,
      dailyCarbs,
      dailyFat,
      estimatedWeeks,
      summary: `Oflayn reja: kuniga ~${dailyCalories} kkal bilan sifatli vazn oshirish uchun kuniga 4 mahal to‘yimli, oqsil va foydali yog‘larga boy ovqatlaning.`,
      meals: [
        {
          mealType: 'Nonushta',
          title: avoidDairy
            ? 'Suli bo‘tqasi, banan, asal va 3 ta tuxum'
            : 'Sutli suli bo‘tqasi, banan, yong‘oq va 2 ta tuxum',
          portion: '1 to‘la kosa bo‘tqa + 1 banan + 20 g yong‘oq',
          calories: Math.round(dailyCalories * 0.25),
          reason: 'Kun boshidayoq yuqori energiya va sifatli oqsil beradi.',
        },
        {
          mealType: 'Tushlik',
          title: 'Palov yoki qovurma lag‘mon (go‘shtli) va salat',
          portion: '1 to‘la porsiya (350–400 g) + 2 bo‘lak non',
          calories: Math.round(dailyCalories * 0.34),
          reason: 'Qayta tiklanish va vazn yig‘ish uchun boy uglevod manbai.',
        },
        {
          mealType: 'Tamaddi',
          title: avoidDairy
            ? 'Banan, yeryong‘oq moyi (yoki yong‘oq) va quritilgan meva'
            : 'Tvorog, banan, mayiz va yong‘oq aralashmasi',
          portion: '1 kosa (250 g) + 30 g yong‘oq',
          calories: Math.round(dailyCalories * 0.16),
          reason: 'Oshqozonni og‘ritmasdan kunlik kaloriyani oshiradi.',
        },
        {
          mealType: 'Kechki ovqat',
          title: 'Mol go‘shti yoki tovuq, guruch/kartoshka va dimlama',
          portion: '180 g go‘sht + 220 g guruch/kartoshka',
          calories: Math.round(dailyCalories * 0.25),
          reason: 'Mushak o‘sishi uchun tun bo‘yi yetarli oqsil va energiya beradi.',
        },
      ],
      recommendedFoods: [
        'Mol va tovuq go‘shti, tuxum',
        'Guruch, grechka, kartoshka va makaron',
        'Yong‘oq, bodom va mayiz',
        'Banan va quritilgan mevalar',
        avoidDairy ? 'Soya va loviya mahsulotlari' : 'To‘la yog‘li tvorog, sut va qatiq',
        'Zaytun yoki pista yog‘i (salatga)',
      ],
      limitFoods: [
        'Faqat shirinlik va gazli suv bilan kaloriya yig‘ish',
        'Ovqatdan oldin ko‘p suv ichib ishtahani bo‘g‘ish',
        'Nonushtani o‘tkazib yuborish',
        'Transyog‘li fastfud va chipslar',
      ],
      tips: [
        'Kuniga 4–5 marta kichikroq, ammo to‘yimli porsiyalarda ovqatlaning.',
        'Sog‘lom massa oshishi uchun haftasiga 2–3 marta kuch mashqlari qo‘shing.',
        'Yong‘oq va quritilgan mevalarni yoningizda olib yuring.',
        'Kuniga 7–8 soat sifatli uxlash tiklanish uchun juda muhim.',
      ],
      currentWeightKg,
      targetWeightKg,
      createdAt: getOffsetDateISO(0),
      isOffline: true,
    };
  }

  return {
    goalTitle: `${currentWeightKg} kg vaznni barqaror saqlash rejasi`,
    goalDirection: 'saqlash',
    dailyCalories,
    dailyProtein,
    dailyCarbs,
    dailyFat,
    estimatedWeeks,
    summary: `Oflayn reja: hozirgi vazningizni sog‘lom saqlash uchun kuniga ~${dailyCalories} kkal atrofida muvozanatli ovqatlaning.`,
    meals: [
      {
        mealType: 'Nonushta',
        title: 'Suli bo‘tqasi, 2 ta tuxum va meva',
        portion: '1 kosa bo‘tqa + 2 ta tuxum',
        calories: Math.round(dailyCalories * 0.26),
        reason: 'Barqaror quvvat va diqqatni saqlaydi.',
      },
      {
        mealType: 'Tushlik',
        title: 'Mastava yoki dimlama va ko‘katli salat',
        portion: '1 kosa (380 g) + 1 bo‘lak non',
        calories: Math.round(dailyCalories * 0.34),
        reason: 'Oqsil, sabzavot va uglevod muvozanatini ta’minlaydi.',
      },
      {
        mealType: 'Tamaddi',
        title: avoidDairy ? 'Olma va 20 g bodom' : '1 stakan qatiq va 1 dona olma',
        portion: '1 porsiya',
        calories: Math.round(dailyCalories * 0.13),
        reason: 'Kechki ochlikni yumshatadi.',
      },
      {
        mealType: 'Kechki ovqat',
        title: 'Tovuq yoki baliq va sabzavotli garnir',
        portion: '150 g go‘sht + 200 g sabzavot',
        calories: Math.round(dailyCalories * 0.27),
        reason: 'Yengil hazm bo‘lib, vaznni bir tekisda ushlab turadi.',
      },
    ],
    recommendedFoods: [
      'Tovuq, baliq, tuxum va mol go‘shti',
      'Grechka, guruch va suli yormasi',
      'Mavsumiy sabzavot va mevalar',
      avoidDairy ? 'Mosh va no‘xat' : 'Qatiq, kefir va tvorog',
      'Foydali yog‘lar (yong‘oq, bodom)',
    ],
    limitFoods: [
      'Haddan tashqari shirin ichimliklar',
      'Kechasi kech ovqatlanish',
      'Ortiqcha qovurilgan fastfud',
      'O‘lchovsiz oq non iste’moli',
    ],
    tips: [
      'Haftasiga bir marta vazningizni o‘lchab, kuzatib boring.',
      'Kunlik suv me’yorini (kamida 1.8–2.2 L) bajaring.',
      'Har kuni 30 daqiqa faol yurish yoki mashq qiling.',
    ],
    currentWeightKg,
    targetWeightKg,
    createdAt: getOffsetDateISO(0),
    isOffline: true,
  };
}
