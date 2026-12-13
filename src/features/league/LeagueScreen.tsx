import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Duel } from '../../lib/types';
import { Button } from '../../components/ui/Button';
import {
  Trophy, Swords, Settings, Crown, Info
} from 'lucide-react';

// 1. Явно задаем тип для таблицы лидеров
type LeaderboardEntry = { name: string; points: number; isMe?: boolean };

const FAKE_TEAMS: LeaderboardEntry[] = [
  { name: 'Тени', points: 95 },
  { name: 'Странники', points: 80 },
  { name: 'Клинки', points: 70 },
  { name: 'Хранители', points: 50 },
  { name: 'Пепел', points: 40 },
];

export function LeagueScreen() {
  const { profile, refresh } = useAuth();
  const [points, setPoints] = useState(0);
  const [duels, setDuels] = useState<Duel[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [isPublic, setIsPublic] = useState(profile?.is_league_public ?? true);
  const [isPro, setIsPro] = useState(profile?.is_pro ?? false);

  const loadData = useCallback(async () => {
    if (!profile?.room_id) return;

    const { data: pts } = await supabase.rpc('get_league_points', { p_room_id: profile.room_id });
    setPoints(pts ?? 0);

    const { data: dData } = await supabase
      .from('duels')
      .select('*')
      .eq('room_id', profile.room_id)
      .neq('status', 'finished');
    setDuels(dData ?? []);
  }, [profile?.room_id]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function togglePrivacy() {
    if (!profile) return;
    const newVal = !isPublic;
    setIsPublic(newVal);
    await supabase.from('profiles').update({ is_league_public: newVal }).eq('id', profile.id);
    if (refresh) await refresh();
  }

  async function togglePro() {
    if (!profile) return;
    const newVal = !isPro;
    setIsPro(newVal);
    await supabase.from('profiles').update({ is_pro: newVal }).eq('id', profile.id);
    if (refresh) await refresh();
  }

  async function createDuel() {
    if (!profile?.room_id) return setError('Нужна комната');
    const { data: partner } = await supabase
      .from('profiles')
      .select('id, username')
      .eq('room_id', profile.room_id)
      .neq('id', profile.id)
      .maybeSingle();

    if (!partner) return setError('Нет партнера для дуэли');

    setBusy('create_duel');
    setError(null);
    try {
      await supabase.rpc('create_duel', { p_opponent_id: partner.id, p_stake: 100 });
      await loadData();
      if (refresh) await refresh();
      alert(`Вызов брошен игроку ${partner.username}!`);
    } catch (e: any) {
      setError(e.message || 'Ошибка создания дуэли');
    } finally { setBusy(null); }
  }

  async function acceptDuel(duelId: string) {
    setBusy(duelId);
    setError(null);
    try {
      await supabase.rpc('accept_duel', { p_duel_id: duelId });
      await loadData();
      if (refresh) await refresh();
    } catch (e: any) {
      setError(e.message || 'Ошибка принятия дуэли');
    } finally { setBusy(null); }
  }

  // 2. Указываем тип для объединенного массива
  const leaderboard: LeaderboardEntry[] = [
    ...FAKE_TEAMS,
    { name: profile?.username || 'Мой отряд', points: points, isMe: true }
  ].sort((a, b) => b.points - a.points);

  return (
    <div className="p-4 space-y-4">
      {/* Микро-лига */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2 text-amber-400">
            <Trophy size={18} /> Микро-лига
          </h2>
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <Info size={12}/> 100 очков/день
          </span>
        </div>
        
        <div className="space-y-1">
          {leaderboard.map((team, idx) => (
            <div 
              key={team.name} 
              className={`flex items-center gap-3 rounded-lg p-2 ${team.isMe ? 'bg-amber-500/20 border border-amber-500/50' : 'bg-slate-700/30'}`}
            >
              <div className={`w-6 text-center font-bold text-xs ${idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-300' : idx === 2 ? 'text-orange-400' : 'text-slate-500'}`}>
                {idx + 1}
              </div>
              <div className={`flex-1 text-sm ${team.isMe ? 'font-bold text-amber-100' : 'text-slate-300'}`}>
                {team.name}
              </div>
              <div className={`font-mono text-sm ${team.isMe ? 'text-amber-400' : 'text-slate-400'}`}>
                {team.points}
              </div>
            </div>
          ))}
        </div>
      </section>

      {error && <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">{error}</div>}

      {/* Дуэли */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2 text-red-400">
            <Swords size={16} /> Дуэль недели
          </h3>
          <Button size="sm" variant="danger" onClick={createDuel} loading={busy === 'create_duel'}>
            Вызвать на 100
          </Button>
        </div>
        
        {duels.length === 0 && <p className="text-xs text-slate-500">Нет активных дуэлей.</p>}

        <div className="space-y-2">
          {duels.map(d => {
            const isMyChallenge = d.initiator_id === profile?.id;
            return (
              <div key={d.id} className="flex items-center justify-between rounded-lg bg-slate-700 p-3 text-sm">
                <div>
                  <p className="font-medium">{isMyChallenge ? 'Вы бросили вызов' : 'Вас вызвали'}</p>
                  <p className="text-xs text-amber-400">Ставка: {d.stake_gold} золота</p>
                </div>
                {d.status === 'pending' && !isMyChallenge ? (
                  <Button size="sm" onClick={() => acceptDuel(d.id)} loading={busy === d.id}>Принять</Button>
                ) : (
                  <span className="text-xs text-slate-400 px-2 bg-slate-800 rounded-full py-1">
                    {d.status === 'pending' ? 'Ожидание' : 'В бою'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Настройки */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Settings size={18} /> Настройки
        </h3>
        
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm">Приватность лиги</p>
            <p className="text-[10px] text-slate-400">Скрыть мой отряд из общего списка</p>
          </div>
          <button 
            onClick={togglePrivacy}
            className={`w-12 h-6 rounded-full transition-colors relative ${isPublic ? 'bg-emerald-500' : 'bg-slate-600'}`}
          >
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isPublic ? 'left-7' : 'left-1'}`} />
          </button>
        </div>

        <div className="h-px w-full bg-slate-700" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm flex items-center gap-1 text-amber-400">
              <Crown size={14} /> PRO-статус
            </p>
            <p className="text-[10px] text-slate-400">149 ₽ соло / 249 ₽ дуо (заглушка)</p>
          </div>
          <button 
            onClick={togglePro}
            className={`w-12 h-6 rounded-full transition-colors relative ${isPro ? 'bg-amber-500' : 'bg-slate-600'}`}
          >
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isPro ? 'left-7' : 'left-1'}`} />
          </button>
        </div>
      </section>
    </div>
  );
}