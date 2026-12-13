// src/components/layout/TabBar.tsx
import { Tent, Swords, Wallet, User, Trophy } from 'lucide-react';

const tabs = [
  { id: 'camp', label: 'Лагерь', icon: Tent },
  { id: 'quests', label: 'Квесты', icon: Swords },
  { id: 'treasury', label: 'Казна', icon: Wallet },
  { id: 'hero', label: 'Герой', icon: User },
  { id: 'league', label: 'Лига', icon: Trophy },
];

export function TabBar({ active, onChange }: { active: string; onChange: (id: string) => void }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 flex justify-around border-t border-slate-800 bg-slate-900/95 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
      {tabs.map(tab => {
        const Icon = tab.icon;
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs ${
              isActive ? 'text-amber-400' : 'text-slate-500'
            }`}
          >
            <Icon size={20} strokeWidth={isActive ? 2.5 : 1.5} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}