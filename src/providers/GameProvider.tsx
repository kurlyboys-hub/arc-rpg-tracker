import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { supabase } from '../lib/supabase';
import { Boss, Profile, Quest, Stats } from '../lib/types';
import { useAuth } from './AuthProvider';
import { useRealtime } from '../hooks/useRealtime';

interface GameContextValue {
  profile: Profile | null;
  stats: Stats | null;
  boss: Boss | null;
  quests: Quest[];
  loading: boolean;
  refresh: () => Promise<void>;
}

const GameContext = createContext<GameContextValue>(null!);

export const useGame = () => useContext(GameContext);

export function GameProvider({ children }: { children: ReactNode }) {
  const { profile: authProfile } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(authProfile);
  const [stats, setStats] = useState<Stats | null>(null);
  const [boss, setBoss] = useState<Boss | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!authProfile) return;
    setLoading(true);
    try {
      const [profileRes, statsRes, bossRes, questsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', authProfile.id).single(),
        supabase.from('stats').select('*').eq('profile_id', authProfile.id).single(),
        authProfile.room_id
          ? supabase
              .from('bosses')
              .select('*')
              .eq('room_id', authProfile.room_id)
              .eq('is_defeated', false)
              .order('summoned_at', { ascending: false })
              .limit(1)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null } as const),
        supabase
          .from('quests')
          .select('*')
          .eq('profile_id', authProfile.id)
          .order('created_at', { ascending: false }),
      ]);

      if (profileRes.data) setProfile(profileRes.data as Profile);
      if (statsRes.data) setStats(statsRes.data as Stats);
      setBoss((bossRes as { data: Boss | null }).data ?? null);
      setQuests((questsRes.data ?? []) as Quest[]);
    } finally {
      setLoading(false);
    }
  }, [authProfile]);

  useEffect(() => {
    setProfile(authProfile);
    if (authProfile) void load();
  }, [authProfile, load]);

  // Realtime: боссы комнаты
  useRealtime<Boss>(
    'bosses',
    authProfile?.room_id ? `room_id=eq.${authProfile.room_id}` : undefined,
    {
      onInsert: row =>
        setBoss(prev =>
          !prev || new Date(row.summoned_at) > new Date(prev.summoned_at) ? row : prev
        ),
      onUpdate: row => setBoss(prev => (prev?.id === row.id ? row : prev)),
      onDelete: () => setBoss(null),
    }
  );

  // Realtime: свои квесты
  useRealtime<Quest>(
    'quests',
    authProfile ? `profile_id=eq.${authProfile.id}` : undefined,
    {
      onInsert: row => setQuests(prev => [row, ...prev]),
      onUpdate: row => setQuests(prev => prev.map(q => (q.id === row.id ? row : q))),
      onDelete: old => setQuests(prev => prev.filter(q => q.id !== old.id)),
    }
  );

  return (
    <GameContext.Provider value={{ profile, stats, boss, quests, loading, refresh: load }}>
      {children}
    </GameContext.Provider>
  );
}