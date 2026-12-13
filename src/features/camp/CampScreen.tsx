import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Boss, MealType } from '../../lib/types';
import { GameImage } from '../../components/assets/GameImage';
import { HPBar } from '../../components/ui/HPBar';
import { ShieldBar } from '../../components/ui/ShieldBar';
import { Button } from '../../components/ui/Button';
import { AdminPanel } from '../admin/AdminPanel'; // <-- Импорт админки
import {
  Coins, Gem, Heart, Flame,
  Utensils, Droplets, Home as HomeIcon,
  Swords, Plus, RussianRuble, X, ShieldAlert // <-- Добавлен ShieldAlert
} from 'lucide-react';

const MEALS: { key: MealType; label: string; icon: typeof Utensils; reward?: string; penalty?: string }[] = [
  { key: 'breakfast',   label: 'Завтрак',           icon: Utensils },
  { key: 'lunch',       label: 'Обед',              icon: Utensils },
  { key: 'dinner',      label: 'Ужин',              icon: Utensils },
  { key: 'home_cooked', label: 'Приготовили дома',  icon: HomeIcon,  reward: '+5' },
  { key: 'fastfood',    label: 'Срыв на фастфуд',   icon: Flame,     penalty: '-5 HP' },
  { key: 'water',       label: '+300 мл воды',      icon: Droplets },
];

export function CampScreen() {
  const { profile, refresh } = useAuth();
  const [bosses, setBosses] = useState<Boss[]>([]);
  const [activeBossId, setActiveBossId] = useState<string | null>(null);
  const [mealsToday, setMealsToday] = useState<Record<string, boolean>>({});
  const [waterCount, setWaterCount] = useState(0);
  
  // Стейт для картинок
  const [assets, setAssets] = useState<Record<string, string>>({});
  
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [showContribute, setShowContribute] = useState(false);
  const [showSummon, setShowSummon] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false); // <-- Стейт для админки

  const today = new Date().toISOString().slice(0, 10);

  const loadAssets = useCallback(async () => {
    const { data } = await supabase
      .from('assets')
      .select('key, url')
      .in('key', ['hero_default', 'camp_default', 'pet_default', 'boss_default']);
      
    if (data) {
      const map: Record<string, string> = {};
      data.forEach(a => { map[a.key] = a.url; });
      setAssets(map);
    }
  }, []);

  const loadBosses = useCallback(async () => {
    if (!profile?.room_id) return;
    const { data } = await supabase
      .from('bosses')
      .select('*')
      .eq('room_id', profile.room_id)
      .eq('is_defeated', false)
      .eq('is_fled', false)
      .order('summoned_at', { ascending: false });
    if (data) {
      setBosses(data);
      if (!activeBossId && data.length > 0) setActiveBossId(data[0].id);
    }
  }, [profile?.room_id, activeBossId]);

  const loadMeals = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('nutrition_log')
      .select('meal_type, log_date')
      .eq('profile_id', profile.id)
      .eq('log_date', today);

    const map: Record<string, boolean> = {};
    let water = 0;
    (data ?? []).forEach(row => {
      if (row.meal_type === 'water') water += 1;
      else map[row.meal_type] = true;
    });
    setMealsToday(map);
    setWaterCount(water);
  }, [profile, today]);

  useEffect(() => {
    void loadAssets();
    void loadBosses();
    void loadMeals();
  }, [loadAssets, loadBosses, loadMeals]);

  async function handleMeal(type: MealType) {
    setBusy(type);
    setError(null);
    try {
      await supabase.rpc('log_meal', { p_meal_type: type });
      await loadMeals();
      if (type === 'home_cooked' || type === 'fastfood') {
         if (refresh) await refresh(); 
      }
    } catch (e: any) {
      setError(e.message || 'Не удалось записать приём');
    } finally {
      setBusy(null);
    }
  }

  async function handleCloseDay() {
    setBusy('close_day');
    try {
      await supabase.rpc('force_daily_check');
      if (refresh) await refresh();
      alert('День закрыт! Проверь кристаллы и стрик.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  const activeBoss = bosses.find(b => b.id === activeBossId) ?? null;

  return (
    <div className="p-4 space-y-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GameImage url={assets['hero_default']} type="hero" size={48} />
          <div>
            <p className="text-sm text-slate-400">{profile?.username}</p>
            <div className="flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1 text-amber-400"><Coins size={16} /> {profile?.gold ?? 0}</span>
              <span className="flex items-center gap-1 text-cyan-400"><Gem size={16} /> {profile?.crystals ?? 0}</span>
              <span className="flex items-center gap-1 text-red-400"><Heart size={16} /> {profile?.hp ?? 0}</span>
              <span className="flex items-center gap-1 text-orange-500" title="Дней подряд">
                <Flame size={16} /> {profile?.streak_days ?? 0}
              </span>
            </div>
          </div>
        </div>
        
        {/* Кнопки справа */}
        <div className="flex gap-2 items-center">
          {profile?.is_admin && (
            <button 
              onClick={() => setShowAdmin(true)} 
              className="text-red-500 bg-red-500/10 p-2 rounded-lg hover:bg-red-500/20 transition-colors"
              title="Админ-панель"
            >
              <ShieldAlert size={18} />
            </button>
          )}
          <button onClick={handleCloseDay} disabled={busy === 'close_day'} className="text-[10px] text-slate-500 hover:text-slate-300 underline">
            Закрыть день
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">{error}</div>
      )}

      <section className="rounded-2xl bg-slate-800 p-4">
        <div className="flex items-center gap-3">
          <GameImage url={assets['camp_default']} type="camp" size={80} />
          <div className="flex-1">
            <h2 className="font-semibold">Лагерь</h2>
            <p className="text-xs text-slate-400">Питомец и спутник</p>
          </div>
          <GameImage url={assets['pet_default']} type="pet" size={48} />
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {bosses.map((b) => (
            <button
              key={b.id}
              onClick={() => setActiveBossId(b.id)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs ${
                activeBossId === b.id ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Swords size={12} /> {b.name}
            </button>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if(!profile?.room_id) return setError('Сначала вступите в комнату');
              setShowSummon(true);
            }}
            className="shrink-0"
          >
            <Plus size={14} /> Призвать
          </Button>
        </div>

        {activeBoss && (
          <div className="rounded-2xl bg-slate-800 p-4 space-y-4">
            <div className="flex items-center gap-3">
              <GameImage url={assets['boss_default']} type="boss" size={64} />
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{activeBoss.name}</h3>
                <p className="text-xs text-slate-400">Дедлайн: {activeBoss.deadline_days} дней</p>
              </div>
            </div>
            <div className="space-y-3">
              <HPBar current={activeBoss.hp_current} max={activeBoss.hp_max} />
              <ShieldBar current={activeBoss.shield_current} max={activeBoss.shield_max} />
            </div>
            <Button fullWidth variant="danger" onClick={() => setShowContribute(true)}>
              <RussianRuble size={16} /> Внести вклад (урон)
            </Button>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <h3 className="font-semibold">Светофор питания</h3>
        <div className="grid grid-cols-2 gap-2">
          {MEALS.map(item => {
            const logged = mealsToday[item.key];
            const isWater = item.key === 'water';
            const disabled = !isWater && logged;

            return (
              <button
                key={item.key}
                onClick={() => handleMeal(item.key)}
                disabled={disabled || busy === item.key}
                className={`flex items-center gap-2 rounded-lg p-3 text-left text-xs transition-colors ${
                  disabled ? 'cursor-not-allowed bg-slate-900 text-slate-600' : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                }`}
              >
                <item.icon size={16} />
                <div className="flex-1">
                  <div>{item.label}</div>
                  {isWater && waterCount > 0 && <div className="text-[10px] text-cyan-400">{waterCount} × 300 мл</div>}
                  {logged && !isWater && <div className="text-[10px] text-emerald-400">уже записано</div>}
                  {item.reward && !logged && <div className="text-[10px] text-amber-400">{item.reward} золота</div>}
                  {item.penalty && !logged && <div className="text-[10px] text-red-400">{item.penalty}</div>}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {showContribute && activeBoss && (
        <ContributeModal 
          bossId={activeBoss.id} 
          onClose={() => setShowContribute(false)} 
          onSuccess={() => { loadBosses(); if(refresh) refresh(); }} 
        />
      )}

      {showSummon && (
        <SummonBossModal 
          onClose={() => setShowSummon(false)} 
          onSuccess={() => { loadBosses(); setShowSummon(false); }} 
        />
      )}

      {/* Рендер Админ-панели */}
      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
    </div>
  );
}

// --- МОДАЛКА УРОНА ПО БОССУ ---
function ContributeModal({ bossId, onClose, onSuccess }: { bossId: string, onClose: () => void, onSuccess: () => void }) {
  const { profile } = useAuth();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const rub = parseInt(amount);
    if (!rub || rub <= 0) { setError('Введите сумму больше нуля'); return; }
    if (!profile) return;
    setBusy(true);
    try {
      const { error: dbErr } = await supabase.from('boss_contributions').insert({
        boss_id: bossId, profile_id: profile.id, amount_rub: rub
      });
      if (dbErr) throw dbErr;
      onSuccess(); onClose();
    } catch (e: any) {
      setError(e.message || 'Ошибка при внесении вклада');
    } finally { 
      setBusy(false); 
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <div className="w-full rounded-t-2xl bg-slate-900 p-4 sm:max-w-md sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-red-400">Урон по боссу</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <p className="text-xs text-slate-400 mb-4">Сколько реальных рублей вы внесли? (Это отнимет ХП у босса)</p>
        <input 
          type="number" 
          value={amount} 
          onChange={e => setAmount(e.target.value)} 
          placeholder="Например: 500" 
          className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-red-500" 
        />
        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <Button fullWidth variant="danger" loading={busy} onClick={submit}>Атаковать</Button>
      </div>
    </div>
  );
}

// --- МОДАЛКА ПРИЗЫВА БОССА ---
function SummonBossModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const [name, setName] = useState('Жадность');
  const [hp, setHp] = useState(1000);
  const [shield, setShield] = useState(100);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) return setError('Введите имя');
    setBusy(true);
    try {
      const { error: rpcError } = await supabase.rpc('summon_boss', {
        p_name: name, p_hp_max: hp, p_shield_max: shield, p_deadline_days: days
      });
      if (rpcError) throw rpcError;
      onSuccess();
    } catch (e: any) {
      setError(e.message || 'Ошибка призыва');
    } finally { 
      setBusy(false); 
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <div className="w-full rounded-t-2xl bg-slate-900 p-4 sm:max-w-md sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-red-400">Призыв Босса</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <label className="block mb-2 text-xs text-slate-400">Имя босса</label>
        <input 
          value={name} 
          onChange={e => setName(e.target.value)} 
          className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-red-500" 
        />
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div>
            <label className="block mb-2 text-xs text-slate-400">HP (Рубли)</label>
            <input 
              type="number" 
              value={hp} 
              onChange={e => setHp(parseInt(e.target.value) || 0)} 
              className="w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-red-500" 
            />
          </div>
          <div>
            <label className="block mb-2 text-xs text-slate-400">Щит (Дисциплина)</label>
            <input 
              type="number" 
              value={shield} 
              onChange={e => setShield(parseInt(e.target.value) || 0)} 
              className="w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-red-500" 
            />
          </div>
        </div>
        <label className="block mb-2 text-xs text-slate-400">Дедлайн (дней)</label>
        <input 
          type="number" 
          value={days} 
          onChange={e => setDays(parseInt(e.target.value) || 1)} 
          className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-red-500" 
        />
        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <Button fullWidth variant="danger" loading={busy} onClick={submit}>Призвать</Button>
      </div>
    </div>
  );
}