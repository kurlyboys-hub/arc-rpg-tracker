// src/App.tsx
import { useState } from 'react';
import { useAuth } from './providers/AuthProvider';
import { Onboarding } from './components/shared/Onboarding';
import { TabBar } from './components/layout/TabBar';
import { CampScreen } from './features/camp/CampScreen';
import { QuestsScreen } from './features/quests/QuestsScreen';
import { TreasuryScreen } from './features/treasury/TreasuryScreen';
import { HeroScreen } from './features/hero/HeroScreen';
import { LeagueScreen } from './features/league/LeagueScreen';
import { AuthFallback } from './components/shared/AuthFallback';

export default function App() {
  const { profile, loading } = useAuth();
  const [tab, setTab] = useState('camp');

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-slate-950 text-slate-300">Загрузка...</div>;
  }
  if (!profile) return <AuthFallback />;

  const needsOnboarding = !profile.onboarding_completed;
  if (needsOnboarding) return <Onboarding />;

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 pt-[env(safe-area-inset-top)] pb-[calc(80px+env(safe-area-inset-bottom))] overflow-y-auto">
      {tab === 'camp' && <CampScreen />}
      {tab === 'quests' && <QuestsScreen />}
      {tab === 'treasury' && <TreasuryScreen />}
      {tab === 'hero' && <HeroScreen />}
      {tab === 'league' && <LeagueScreen />}
      <TabBar active={tab} onChange={setTab} />
    </div>
  );
}