import { useState } from 'react';
import { Check, Download, Smartphone, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
}

export function PWAInstallButton({ variant = 'card' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (variant === 'compact') {
    if (isInstalled) return null;
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={() => (isInstallable ? void install() : setShowIOSGuide(true))}
          className="min-h-[38px] px-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download size={14} />
          O‘rnatish
        </button>
        {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Telefon va kompyuterga o‘rnatish
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {isOnline
                ? 'Onlayn — telefon va kompyuterda alohida ilova sifatida o‘rnatiladi hamda internetsiz ishlaydi.'
                : 'Hozir oflayn — keshlangan baza, kundalik va oflayn hisoblagich ishlamoqda.'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
            {isOnline ? <Smartphone size={19} /> : <WifiOff size={19} />}
          </div>
        </div>

        {isInstalled ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400 pt-1">
            <Check size={15} />
            TaomAI qurilmangizga o‘rnatilgan
          </div>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="w-full min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download size={16} />
            Ilovani o‘rnatish (Telefon / Komp)
          </button>
        ) : isIOS ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download size={15} />
            iPhone / iPad ga o‘rnatish yo‘riqnomasi
          </button>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            Brauzer menyusidan «Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish» orqali telefon va kompyuterga o‘rnatishingiz mumkin.
          </p>
        )}
      </section>

      {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}
    </>
  );
}

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <h3 id="ios-install-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
          iPhone / iPad ga o‘rnatish
        </h3>
        <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <li>1. Safari pastki panelidagi <strong>Ulashish (Share)</strong> tugmasini bosing.</li>
          <li>2. Pastga tushib, <strong>Bosh ekranga qo‘shish (Add to Home Screen)</strong> bandini tanlang.</li>
          <li>3. Yuqoridagi <strong>Qo‘shish (Add)</strong> tugmasini bosing — TaomAI oflayn ham ishlaydi.</li>
        </ol>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-teal-700 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-600 cursor-pointer"
        >
          Tushunarli
        </button>
      </div>
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-lg"
    >
      <WifiOff size={14} />
      <span>Oflayn rejim · Baza va kundalik ishlayapti</span>
    </div>
  );
}
