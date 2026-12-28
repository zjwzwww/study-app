import React from 'react';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastBanner: React.FC = () => {
  const { toast } = useApp();
  if (!toast) return null;

  const toneStyle =
    toast.tone === 'levelup'
      ? 'bg-slate-900 text-amber-300 border-amber-400/40 shadow-lg'
      : toast.tone === 'success'
      ? 'bg-slate-900 text-white border-slate-800 shadow-lg'
      : 'bg-white text-slate-800 border-slate-200 shadow-lg';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4 md:top-20">
      <div
        key={toast.id}
        className={`flex max-w-md items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold ${
          toast.tone === 'levelup' ? 'animate-badge-pop' : 'animate-fade-up'
        } ${toneStyle}`}
      >
        {toast.tone === 'levelup' ? (
          <Award className="h-4 w-4 shrink-0 text-amber-400" />
        ) : toast.tone === 'success' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
};
