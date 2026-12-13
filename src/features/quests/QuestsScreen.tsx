import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Quest, QuestType, StatBranch } from '../../lib/types';
import { Button } from '../../components/ui/Button';
import {
  CheckCircle, Circle, Coins, Plus, X, Gem, Star,
  Dumbbell, Brain, Flame, Wallet, Sparkles, Trash2
} from 'lucide-react';

const BRANCHES: { key: StatBranch; label: string; icon: typeof Dumbbell }[] = [
  { key: 'endurance', label: 'Выносливость', icon: Dumbbell },
  { key: 'intellect', label: 'Интеллект',    icon: Brain },
  { key: 'will',      label: 'Воля',         icon: Flame },
  { key: 'treasury',  label: 'Казна',        icon: Wallet },
  { key: 'charisma',  label: 'Харизма',      icon: Sparkles },
];

const TEMPLATES: Record<StatBranch, { title: string; gold: number; xp: number }[]> = {
  endurance: [{ title: 'Утренняя зарядка', gold: 10, xp: 5 }, { title: '10 000 шагов', gold: 15, xp: 10 }],
  intellect: [{ title: 'Чтение 20 минут', gold: 10, xp: 5 }, { title: 'Урок иностранного', gold: 15, xp: 10 }],
  will: [{ title: 'План на день', gold: 10, xp: 5 }, { title: 'Лечь до 23:00', gold: 10, xp: 5 }],
  treasury: [{ title: 'Записать траты', gold: 10, xp: 5 }, { title: 'Проверить бюджет', gold: 10, xp: 5 }],
  charisma: [{ title: 'Комплимент партнёру', gold: 10, xp: 5 }, { title: 'Час без телефона', gold: 15, xp: 10 }],
};

export function QuestsScreen() {
  const { profile } = useAuth();
  const [quests, setQuests] = useState<Quest[]>([]);
  const [filter, setFilter] = useState<QuestType>('daily');
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const loadQuests = useCallback(async () => {
    if (!profile) return;
    let query = supabase.from('quests').select('*').eq('type', filter);

    if (filter === 'daily') {
      // Показываем квесты на сегодня ИЛИ повторяющиеся
      query = query.eq('profile_id', profile.id).or(`due_date.eq.${today},repeat_type.neq.none`);
    } else if (filter === 'errand') {
      query = query.eq('profile_id', profile.id);
    }

    const { data, error: qerr } = await query.order('created_at', { ascending: false });
    if (qerr) { setError(qerr.message); return; }
    setQuests(data ?? []);
  }, [profile, filter, today]);

  useEffect(() => { void loadQuests(); }, [loadQuests]);

  async function toggleQuest(q: Quest) {
    if (!profile) return;
    setBusy(q.id);
    try {
      if (q.type === 'pair') {
        await supabase.from('pair_quest_completions').insert({ quest_id: q.id, profile_id: profile.id });
      } else {
        await supabase.from('quests').update({
          is_completed: !q.is_completed,
          completed_at: !q.is_completed ? new Date().toISOString() : null,
        }).eq('id', q.id);
      }
      await loadQuests();
    } catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(null); }
  }

  async function deleteQuest(id: string) {
    if (!confirm('Удалить этот квест?')) return;
    setBusy(id);
    try {
      await supabase.from('quests').delete().eq('id', id);
      await loadQuests();
    } catch (e: any) { setError(e.message || 'Ошибка удаления'); } finally { setBusy(null); }
  }

  async function createQuest(input: { title: string; branch: StatBranch; gold: number; xp: number; crystals: number; type: QuestType; repeat: string; }) {
    if (!profile) return;
    const payload = {
      profile_id: profile.id,
      room_id: input.type === 'pair' ? profile.room_id : null,
      title: input.title, type: input.type, stat_branch: input.branch,
      gold_reward: input.gold, xp_reward: input.xp, crystal_reward: input.crystals,
      due_date: input.type === 'daily' ? today : null,
      repeat_type: input.repeat,
    };
    const { error: ierr } = await supabase.from('quests').insert(payload);
    if (ierr) throw new Error(ierr.message);
    setShowCreate(false); await loadQuests();
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {(['daily', 'pair', 'errand'] as QuestType[]).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-sm ${filter === f ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>
              {f === 'daily' ? 'Сегодня' : f === 'pair' ? 'Парные' : 'Поручения'}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus size={14} /> Новый</Button>
      </div>

      {error && <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">{error}</div>}
      {quests.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Пусто. Создайте квест.</p>}

      <div className="space-y-2">
        {quests.map(q => (
          <div key={q.id} className="flex items-center gap-3 rounded-xl bg-slate-800 p-3">
            <button onClick={() => toggleQuest(q)} disabled={busy === q.id || q.is_completed} className="shrink-0">
              {q.is_completed ? <CheckCircle className="text-emerald-400" size={24} /> : <Circle className="text-slate-500" size={24} />}
            </button>
            <div className="flex-1">
              <p className={`font-medium ${q.is_completed ? 'text-slate-500 line-through' : ''}`}>{q.title}</p>
              <div className="flex items-center gap-3 text-xs mt-1">
                <span className="flex items-center gap-1 text-amber-400"><Coins size={12} /> +{q.gold_reward}</span>
                <span className="flex items-center gap-1 text-amber-200"><Star size={12} /> +{q.xp_reward} XP</span>
                {q.crystal_reward > 0 && <span className="flex items-center gap-1 text-cyan-400"><Gem size={12} /> +{q.crystal_reward}</span>}
                {q.repeat_type !== 'none' && <span className="text-slate-500 text-[10px] ml-auto border border-slate-600 px-1 rounded">Повтор</span>}
              </div>
            </div>
            <button onClick={() => deleteQuest(q.id)} disabled={busy === q.id} className="text-slate-600 hover:text-red-400 p-2">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>

      {showCreate && <CreateQuestModal defaultType={filter} onClose={() => setShowCreate(false)} onCreate={createQuest} />}
    </div>
  );
}

function CreateQuestModal({ defaultType, onClose, onCreate }: { defaultType: QuestType; onClose: () => void; onCreate: (input: any) => Promise<void>; }) {
  const [title, setTitle] = useState('');
  const [branch, setBranch] = useState<StatBranch>('endurance');
  const [gold, setGold] = useState(10);
  const [xp, setXp] = useState(5);
  const [crystals, setCrystals] = useState(0);
  const [type, setType] = useState<QuestType>(defaultType);
  const [repeat, setRepeat] = useState('none'); // none, daily, weekdays, weekends
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyTemplate(t: any) { setTitle(t.title); setGold(t.gold); setXp(t.xp); }

  async function submit() {
    if (!title.trim()) { setError('Введите название'); return; }
    setBusy(true);
    try { await onCreate({ title: title.trim(), branch, gold, xp, crystals, type, repeat }); } 
    catch (e: any) { setError(e.message || 'Ошибка'); } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-slate-900 p-4 sm:max-w-md sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Новый квест</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>

        <div className="mb-3 flex gap-2">
          {(['daily', 'pair', 'errand'] as QuestType[]).map(t => (
            <button key={t} onClick={() => setType(t)}
              className={`flex-1 rounded-lg py-1.5 text-xs ${type === t ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>
              {t === 'daily' ? 'Сегодня' : t === 'pair' ? 'Парный' : 'Поручение'}
            </button>
          ))}
        </div>

        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Название квеста" className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none" />

        <div className="mb-3 grid grid-cols-5 gap-1">
          {BRANCHES.map(b => (
            <button key={b.key} onClick={() => setBranch(b.key)}
              className={`flex flex-col items-center gap-1 rounded-lg p-2 text-[10px] ${branch === b.key ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
              <b.icon size={16} /> {b.label}
            </button>
          ))}
        </div>

        <div className="mb-3 space-y-1">
          <p className="text-xs text-slate-400">Шаблоны</p>
          {TEMPLATES[branch].map(t => (
            <button key={t.title} onClick={() => applyTemplate(t)} className="block w-full rounded-lg bg-slate-800 p-2 text-left text-xs hover:bg-slate-700">
              {t.title} · <span className="text-amber-400">+{t.gold} зол.</span> · <span className="text-amber-200">+{t.xp} XP</span>
            </button>
          ))}
        </div>

        {type === 'daily' && (
          <div className="mb-3">
            <p className="text-xs text-slate-400 mb-1">Повторять:</p>
            <select value={repeat} onChange={e => setRepeat(e.target.value)} className="w-full rounded-lg bg-slate-800 p-2 text-sm text-white outline-none">
              <option value="none">Один раз</option>
              <option value="daily">Каждый день</option>
              <option value="weekdays">Только будни (Пн-Пт)</option>
              <option value="weekends">Только выходные (Сб-Вс)</option>
            </select>
          </div>
        )}

        <div className="mb-3 grid grid-cols-3 gap-2">
          <div><span className="text-xs text-slate-400">Золото</span><input type="number" min={1} value={gold} onChange={e => setGold(parseInt(e.target.value) || 1)} className="w-full rounded-lg bg-slate-800 p-2 text-sm mt-1" /></div>
          <div><span className="text-xs text-slate-400">Опыт (XP)</span><input type="number" min={1} value={xp} onChange={e => setXp(parseInt(e.target.value) || 1)} className="w-full rounded-lg bg-slate-800 p-2 text-sm mt-1" /></div>
          <div><span className="text-xs text-slate-400">Кристаллы</span><input type="number" min={0} value={crystals} onChange={e => setCrystals(parseInt(e.target.value) || 0)} className="w-full rounded-lg bg-slate-800 p-2 text-sm mt-1" /></div>
        </div>

        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <Button fullWidth loading={busy} onClick={submit}>Создать</Button>
      </div>
    </div>
  );
}