import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { DEPTH_META } from '../types/learning';
import type { DepthLevel } from '../types/learning';
import { FuriganaText } from './FuriganaText';

export const DepthBadge: React.FC<{ depth: DepthLevel; showKey?: boolean }> = ({
  depth,
  showKey = true,
}) => {
  const info = DEPTH_META[depth];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${info.badgeClass}`}
    >
      <span>{info.label}</span>
      {showKey && <span className="font-mono text-[10px] opacity-75">· {info.enLabel}</span>}
    </span>
  );
};

export const PitfallBox: React.FC<{
  label: string;
  text: string;
  showFurigana?: boolean;
}> = ({ label, text, showFurigana = false }) => {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-200/90 bg-amber-50/75 p-3.5 pl-4">
      <span
        aria-hidden="true"
        className="absolute inset-y-2.5 left-1.5 w-1 rounded-full bg-amber-500/80"
      />
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-amber-950/90 sm:text-sm">
        <FuriganaText text={text} showFurigana={showFurigana} />
      </p>
    </div>
  );
};
