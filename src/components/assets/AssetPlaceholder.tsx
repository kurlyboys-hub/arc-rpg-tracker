// src/components/assets/AssetPlaceholder.tsx
import { Shield, Sword, Crown, Coins, Gem } from 'lucide-react';

type AssetKey = 'hero' | 'boss' | 'pet' | 'camp' | 'skin' | 'cloak';

export function AssetPlaceholder({ type, size = 64 }: { type: AssetKey; size?: number }) {
  const icons = {
    hero: Shield,
    boss: Sword,
    pet: Crown,
    camp: Coins,
    skin: Gem,
    cloak: Shield,
  };
  const Icon = icons[type] || Shield;

  return (
    <div
      className="flex items-center justify-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-slate-300"
      style={{ width: size, height: size }}
    >
      <Icon size={size * 0.5} strokeWidth={1.5} />
    </div>
  );
}