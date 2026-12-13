import { RussianRuble } from 'lucide-react';

interface HPBarProps {
  current: number;
  max: number;
}

export function HPBar({ current, max }: HPBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <RussianRuble size={12} /> Здоровье босса
        </span>
        <span className="font-mono text-slate-300">
          {current} / {max}
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-900">
        <div
          className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}