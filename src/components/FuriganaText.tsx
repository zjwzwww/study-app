import React from 'react';

interface FuriganaTextProps {
  text: string;
  showFurigana?: boolean;
  className?: string;
}

const RUBY_PATTERN = /([一-龯々ヶ]+)\[([^\]]+)\]/g;

export function stripFuriganaMarkup(text: string): string {
  return text.replace(RUBY_PATTERN, '$1');
}

export const FuriganaText: React.FC<FuriganaTextProps> = ({
  text,
  showFurigana = true,
  className,
}) => {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(RUBY_PATTERN.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const kanji = match[1];
    const reading = match[2];
    parts.push(
      <ruby key={`${match.index}-${kanji}`}>
        {kanji}
        {showFurigana && <rt>{reading}</rt>}
      </ruby>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
};
