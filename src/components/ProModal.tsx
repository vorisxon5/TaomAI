import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { FREE_DAILY_SCAN_LIMIT } from '../data/foods';

interface ProModalProps {
  isOpen: boolean;
  isPro: boolean;
  onClose: () => void;
  onTogglePro: (next: boolean) => void;
}

export function ProModal({ isOpen, isPro, onClose, onTogglePro }: ProModalProps) {
  const [billing, setBilling] = useState<'yillik' | 'oylik'>('yillik');

  if (!isOpen) return null;

  const features = [
    {
      label: 'AI rasm va matn tahlili',
      free: `${FREE_DAILY_SCAN_LIMIT} ta / kun`,
      pro: 'Cheksiz',
    },
    {
      label: 'O‘zbek milliy taomlar bazasi',
      free: 'Bor',
      pro: 'Bor',
    },
    {
      label: 'Suv va vazn nazorati',
      free: 'Bor',
      pro: 'Bor',
    },
    {
      label: 'Tarkib bo‘yicha batafsil tavsiya',
      free: 'Qisqa',
      pro: 'To‘liq',
    },
    {
      label: 'Ma’lumotlar zaxira eksporti',
      free: 'JSON',
      pro: 'JSON (kengaytirilgan)',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full overflow-hidden animate-settle">
        <div className="p-6 pb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">TaomAI Pro</p>
            <h2 id="pro-modal-title" className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Cheksiz AI tahlil va to‘liq nazorat
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-w-[38px] min-h-[38px] rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 pb-6 space-y-5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setBilling('yillik')}
              className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                billing === 'yillik'
                  ? 'border-teal-700 bg-teal-50/60 dark:bg-teal-950/40 dark:border-teal-600'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <p className="text-xs font-medium text-teal-800 dark:text-teal-300">Yillik · 40% tejang</p>
              <p className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                249 000
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">so‘m / yil (~21 ming/oy)</p>
            </button>

            <button
              type="button"
              onClick={() => setBilling('oylik')}
              className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                billing === 'oylik'
                  ? 'border-teal-700 bg-teal-50/60 dark:bg-teal-950/40 dark:border-teal-600'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Oylik tarif</p>
              <p className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                35 000
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">so‘m / oy</p>
            </button>
          </div>

          <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200/80 dark:border-slate-800 grid grid-cols-12 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span className="col-span-6">Imkoniyat</span>
              <span className="col-span-3 text-center">Bepul</span>
              <span className="col-span-3 text-center text-teal-800 dark:text-teal-400">Pro</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {features.map((f) => (
                <div key={f.label} className="px-4 py-2.5 grid grid-cols-12 items-center gap-1">
                  <span className="col-span-6 text-slate-800 dark:text-slate-200 font-medium">{f.label}</span>
                  <span className="col-span-3 text-center text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {f.free}
                  </span>
                  <span className="col-span-3 text-center text-teal-800 dark:text-teal-400 font-semibold font-mono tabular-nums">
                    {f.pro}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Sinov rejimi: hozircha to‘lov tizimi (Payme/Click/Google Play) ulanmagan — quyidagi tugma orqali Pro rejimni shu qurilmada sinab ko‘rishingiz mumkin.
          </p>

          <div className="flex flex-col gap-2">
            {!isPro ? (
              <button
                type="button"
                onClick={() => {
                  onTogglePro(true);
                  onClose();
                }}
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Check size={17} />
                Pro rejimni sinab ko‘rish ({billing === 'yillik' ? 'Yillik' : 'Oylik'})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onTogglePro(false);
                  onClose();
                }}
                className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer transition-colors"
              >
                Bepul rejimga qaytish
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
