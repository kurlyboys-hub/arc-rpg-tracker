import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Stats, AssetItem, IrlReward } from '../../lib/types';
import { GameImage } from '../../components/assets/GameImage';
import { Button } from '../../components/ui/Button';
import { Coins, Gem, Plus, ShoppingBag, Gift, X, Star, Flame } from 'lucide-react';

const STAT_LABELS: Record<keyof Stats, string> = {
  endurance: 'Выносливость', intellect: 'Интеллект', will: 'Воля', treasury: 'Казна', charisma: 'Харизма',
};

export function HeroScreen() {
  const { profile, refresh } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [rewards, setRewards] = useState<IrlReward[]>([]);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showNewReward, setShowNewReward] = useState(false);

  const [heroAvatar, setHeroAvatar] = useState<string | undefined>();

  const loadData = useCallback(async () => {
    if (!profile) return;

    const { data: heroData } = await supabase.from('assets').select('url').eq('key', 'hero_default').maybeSingle();
    if (heroData) setHeroAvatar(heroData.url);

    let { data: statsData } = await supabase.from('stats').select('*').eq('profile_id', profile.id).maybeSingle();
    if (!statsData) {
      const { data: newStats } = await supabase.from('stats').insert({ profile_id: profile.id }).select().single();
      statsData = newStats;
    }
    setStats(statsData);

    const [assetsRes, rewardsRes, ownedRes] = await Promise.all([
      supabase.from('assets').select('*').gt('price_gold', 0),
      supabase.from('irl_rewards').select('*').eq('profile_id', profile.id).eq('is_active', true),
      supabase.from('owned_assets').select('asset_id').eq('profile_id', profile.id),
    ]);

    setAssets(assetsRes.data ?? []);
    setRewards(rewardsRes.data ?? []);
    setOwnedIds(new Set((ownedRes.data ?? []).map(r => r.asset_id)));
  }, [profile]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function buyCosmetic(assetId: string) {
    setBusy(assetId); setError(null);
    try {
      await supabase.rpc('buy_cosmetic', { p_asset_id: assetId });
      await loadData(); if (refresh) await refresh();
    } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(null); }
  }

  async function claimReward(rewardId: string) {
    setBusy(rewardId); setError(null);
    try {
      await supabase.rpc('claim_reward', { p_reward_id: rewardId });
      await loadData(); if (refresh) await refresh();
    } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(null); }
  }

  async function createReward(title: string, cost: number) {
    if (!profile) return;
    await supabase.from('irl_rewards').insert({ profile_id: profile.id, title, crystal_cost: cost });
    setShowNewReward(false); await loadData();
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-4">
        <GameImage url={heroAvatar} type="hero" size={96} />
        <div>
          <h2 className="text-lg font-bold">{profile?.username}</h2>
          <p className="text-sm text-slate-400">Уровень приключенца</p>
        </div>
      </div>

      <section className="rounded-2xl bg-gradient-to-r from-orange-500/20 to-red-500/10 p-4 border border-orange-500/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-orange-500/20 rounded-xl">
            <Flame className="text-orange-500" size={24} />
          </div>
          <div>
            <h3 className="font-semibold text-orange-400">Серия дней</h3>
            <p className="text-xs text-slate-400">Закрывай все дейлики 100%</p>
          </div>
        </div>
        <div className="text-2xl font-bold text-orange-400 font-mono">
          {profile?.streak_days ?? 0}
        </div>
      </section>

      <section className="rounded-2xl bg-slate-800 p-4 space-y-4">
        <h3 className="font-semibold">Характеристики</h3>
        {stats && (Object.keys(STAT_LABELS) as Array<keyof Stats>).map(key => {
          const xp = stats[key];
          const level = Math.floor(xp / 10) + 1;
          const progress = (xp % 10) * 10;

          return (
            <div key={key} className="space-y-1">
              <div className="flex justify-between items-end text-sm">
                <span>{STAT_LABELS[key]}</span>
                <span className="font-mono text-amber-400">Ур. {level}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                <div className="h-full bg-amber-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>{xp % 10} / 10 XP</span>
                {level >= 5 && <span className="text-emerald-400 flex items-center gap-1"><Star size={10}/> Бонус +5% к золоту</span>}
              </div>
            </div>
          );
        })}
      </section>

      {error && <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">{error}</div>}

      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-amber-400"><ShoppingBag size={16} /> Лавка · За золото</h3>
          <p className="text-xs text-slate-400">Скины, плащи, питомцы. Игровое.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {assets.map(a => {
            const owned = ownedIds.has(a.id);
            const affordable = (profile?.gold ?? 0) >= a.price_gold;
            return (
              <button key={a.id} onClick={() => buyCosmetic(a.id)} disabled={owned || !affordable || busy === a.id}
                className={`flex flex-col items-center rounded-lg p-3 text-center text-xs transition-colors ${owned ? 'bg-slate-900 text-slate-600' : affordable ? 'bg-slate-700 text-slate-100 hover:bg-slate-600' : 'bg-slate-900 text-slate-600'}`}>
                
                <GameImage url={a.url} type="skin" size={64} className="mb-2" />
                
                <div className="font-medium truncate w-full">{a.key}</div>
                <div className="mt-1 flex items-center gap-1 text-amber-400"><Coins size={10} /> {a.price_gold}</div>
                {owned && <div className="mt-1 text-emerald-400">куплено</div>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-cyan-400"><Gift size={16} /> Лавка · IRL</h3>
            <p className="text-xs text-slate-400">За кристаллы. Реальные награды.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setShowNewReward(true)}><Plus size={12} /></Button>
        </div>
        <div className="space-y-2">
          {rewards.map(r => {
            const can = (profile?.crystals ?? 0) >= r.crystal_cost;
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-lg bg-slate-700 p-3 text-sm">
                <div className="flex-1">{r.title}</div>
                <span className="flex items-center gap-1 text-cyan-400"><Gem size={12} /> {r.crystal_cost}</span>
                <Button size="sm" variant={can ? 'primary' : 'ghost'} disabled={!can || busy === r.id} onClick={() => claimReward(r.id)}>Обменять</Button>
              </div>
            );
          })}
          {rewards.length === 0 && <p className="text-xs text-slate-500">Добавьте первую IRL-награду.</p>}
        </div>
      </section>

      {showNewReward && <NewRewardModal onClose={() => setShowNewReward(false)} onCreate={createReward} />}
    </div>
  );
}

function NewRewardModal({ onClose, onCreate }: { onClose: () => void; onCreate: (title: string, cost: number) => Promise<void>; }) {
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!title.trim()) { setError('Введите название'); return; }
    setBusy(true);
    try { await onCreate(title.trim(), cost); } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <div className="w-full rounded-t-2xl bg-slate-900 p-4 sm:max-w-md sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-cyan-400">Новая IRL-награда</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Например: Вечер без дел" className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-cyan-500" />
        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs text-slate-400">Цена:</span>
          <input type="number" min={1} value={cost} onChange={e => setCost(parseInt(e.target.value) || 1)} className="w-20 rounded-lg bg-slate-800 p-2 text-sm" />
          <Gem size={14} className="text-cyan-400" />
        </div>
        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <Button fullWidth loading={busy} onClick={submit}>Создать</Button>
      </div>
    </div>
  );
}