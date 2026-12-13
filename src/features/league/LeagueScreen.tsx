import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Duel } from '../../lib/types';
import { Button } from '../../components/ui/Button';
import {
  Trophy, Swords, Settings, Crown, Info, Users, Copy, CheckCircle
} from 'lucide-react';

type LeaderboardEntry = { name: string; points: number; isMe?: boolean };

const FAKE_TEAMS: LeaderboardEntry[] = [
  { name: 'Тени', points: 95 }, { name: 'Странники', points: 80 },
  { name: 'Клинки', points: 70 }, { name: 'Хранители', points: 50 },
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

  // Для комнаты
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async () => {
    if (!profile?.room_id) return;

    const { data: pts } = await supabase.rpc('get_league_points', { p_room_id: profile.room_id });
    setPoints(pts ?? 0);

    const { data: dData } = await supabase.from('duels').select('*').eq('room_id', profile.room_id).neq('status', 'finished');
    setDuels(dData ?? []);

    const { data: room } = await supabase.from('rooms').select('code').eq('id', profile.room_id).single();
    if (room) setRoomCode(room.code);
  }, [profile?.room_id]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function togglePrivacy() {
    if (!profile) return;
    const newVal = !isPublic; setIsPublic(newVal);
    await supabase.from('profiles').update({ is_league_public: newVal }).eq('id', profile.id);
  }

  async function togglePro() {
    if (!profile) return;
    const newVal = !isPro; setIsPro(newVal);
    await supabase.from('profiles').update({ is_pro: newVal }).eq('id', profile.id);
  }

  async function createDuel() {
    if (!profile?.room_id) return setError('Нужна комната');
    const { data: partner } = await supabase.from('profiles').select('id, username').eq('room_id', profile.room_id).neq('id', profile.id).maybeSingle();
    if (!partner) return setError('Нет партнера для дуэли');

    setBusy('create_duel'); setError(null);
    try {
      await supabase.rpc('create_duel', { p_opponent_id: partner.id, p_stake: 100 });
      await loadData(); if (refresh) await refresh();
      alert(`Вызов брошен игроку ${partner.username}!`);
    } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(null); }
  }

  async function acceptDuel(duelId: string) {
    setBusy(duelId); setError(null);
    try {
      await supabase.rpc('accept_duel', { p_duel_id: duelId });
      await loadData(); if (refresh) await refresh();
    } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(null); }
  }

  async function handleJoinRoom() {
    if (!joinCode.trim()) return;
    setBusy('join'); setError(null);
    try {
      await supabase.rpc('join_room_by_code', { p_code: joinCode.trim() });
      if (refresh) await refresh();
      alert('Вы успешно присоединились к комнате!');
    } catch (e: any) {
      setError(e.message || 'Ошибка входа в комнату');
    } finally { setBusy(null); }
  }

  function copyInvite() {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const leaderboard: LeaderboardEntry[] = [
    ...FAKE_TEAMS, { name: profile?.username || 'Мой отряд', points: points, isMe: true }
  ].sort((a, b) => b.points - a.points);

  return (
    <div className="p-4 space-y-4">
      {/* Блок комнаты (Кооп) */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3 border border-amber-500/30">
        <h3 className="font-semibold flex items-center gap-2 text-amber-500">
          <Users size={18} /> Ваш Отряд
        </h3>
        {profile?.room_id ? (
          <div>
            <p className="text-xs text-slate-400 mb-2">Код для приглашения партнера:</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-lg bg-slate-900 p-3 text-center font-mono text-lg tracking-widest text-amber-400">
                {roomCode || 'Загрузка...'}
              </div>
              <Button variant="secondary" onClick={copyInvite} className="px-3">
                {copied ? <CheckCircle size={16} className="text-emerald-400" /> : <Copy size={16} />}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-400">У вас нет отряда. Введите код партнера:</p>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ARC-XXXX"
                className="flex-1 rounded-lg bg-slate-900 p-2 text-sm text-center font-mono outline-none"
              />
              <Button onClick={handleJoinRoom} loading={busy === 'join'}>Войти</Button>
            </div>
          </div>
        )}
      </section>

      {/* Микро-лига */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2 text-amber-400"><Trophy size={18} /> Микро-лига</h2>
          <span className="text-xs text-slate-400 flex items-center gap-1"><Info size={12}/> Макс 100 очков</span>
        </div>
        <div className="space-y-1">
          {leaderboard.map((team, idx) => (
            <div key={team.name} className={`flex items-center gap-3 rounded-lg p-2 ${team.isMe ? 'bg-amber-500/20 border border-amber-500/50' : 'bg-slate-700/30'}`}>
              <div className={`w-6 text-center font-bold text-xs ${idx === 0 ? 'text-amber-400' : 'text-slate-500'}`}>{idx + 1}</div>
              <div className={`flex-1 text-sm ${team.isMe ? 'font-bold text-amber-100' : 'text-slate-300'}`}>{team.name}</div>
              <div className={`font-mono text-sm ${team.isMe ? 'text-amber-400' : 'text-slate-400'}`}>{team.points}</div>
            </div>
          ))}
        </div>
      </section>

      {error && <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">{error}</div>}

      {/* Дуэли */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2 text-red-400"><Swords size={16} /> Дуэль</h3>
          <Button size="sm" variant="danger" onClick={createDuel} loading={busy === 'create_duel'}>Вызвать на 100</Button>
        </div>
        {duels.map(d => (
          <div key={d.id} className="flex items-center justify-between rounded-lg bg-slate-700 p-3 text-sm">
            <div>
              <p className="font-medium">{d.initiator_id === profile?.id ? 'Вы бросили вызов' : 'Вас вызвали'}</p>
              <p className="text-xs text-amber-400">Ставка: {d.stake_gold}</p>
            </div>
            {d.status === 'pending' && d.initiator_id !== profile?.id && (
              <Button size="sm" onClick={() => acceptDuel(d.id)} loading={busy === d.id}>Принять</Button>
            )}
          </div>
        ))}
      </section>

      {/* Настройки */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-4">
        <h3 className="font-semibold flex items-center gap-2"><Settings size={18} /> Настройки</h3>
        <div className="flex items-center justify-between">
          <p className="text-sm">Приватность лиги</p>
          <button onClick={togglePrivacy} className={`w-12 h-6 rounded-full relative ${isPublic ? 'bg-emerald-500' : 'bg-slate-600'}`}>
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white ${isPublic ? 'left-7' : 'left-1'}`} />
          </button>
        </div>
        <div className="h-px w-full bg-slate-700" />
        <div className="flex items-center justify-between">
          <p className="text-sm text-amber-400 flex items-center gap-1"><Crown size={14} /> PRO-статус</p>
          <button onClick={togglePro} className={`w-12 h-6 rounded-full relative ${isPro ? 'bg-amber-500' : 'bg-slate-600'}`}>
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white ${isPro ? 'left-7' : 'left-1'}`} />
          </button>
        </div>
      </section>
    </div>
  );
}