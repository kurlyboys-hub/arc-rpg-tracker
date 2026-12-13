import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Transaction } from '../../lib/types';
import { Button } from '../../components/ui/Button';
import {
  Coins, Gem, Lock, Plus, X, ArrowDownRight, ArrowUpRight, Wallet, History
} from 'lucide-react';

export function TreasuryScreen() {
  const { profile, refresh } = useAuth();
  const [weekImpulse, setWeekImpulse] = useState(0);
  const [weekLimit, setWeekLimit] = useState(5000);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [realBalance, setRealBalance] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);

  const [modalMode, setModalMode] = useState<'income' | 'expense' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekStartStr = weekStart.toISOString().slice(0, 10);

    const [limitRes, txRes] = await Promise.all([
      supabase.from('impulse_limits').select('weekly_limit_rub').eq('profile_id', profile.id).maybeSingle(),
      supabase
        .from('transactions')
        .select('*')
        .eq('profile_id', profile.id)
        .order('occurred_at', { ascending: false }),
    ]);

    if (limitRes.data) setWeekLimit(limitRes.data.weekly_limit_rub);
    
    const txs = txRes.data ?? [];
    setTransactions(txs);

    // Считаем баланс
    let inc = 0;
    let exp = 0;
    let impulseThisWeek = 0;

    txs.forEach(t => {
      if (t.category === 'income') inc += t.amount_rub;
      else exp += t.amount_rub;

      // Считаем импульсы за текущую неделю для полоски
      if (t.category === 'impulse' && t.occurred_at >= weekStartStr) {
        impulseThisWeek += t.amount_rub;
      }
    });

    setTotalIncome(inc);
    setTotalExpense(exp);
    setRealBalance(inc - exp);
    setWeekImpulse(impulseThisWeek);
  }, [profile]);

  useEffect(() => { void load(); }, [load]);

  const impulsePct = weekLimit > 0 ? Math.min(100, (weekImpulse / weekLimit) * 100) : 0;
  const impulseOver = weekImpulse > weekLimit;

  return (
    <div className="p-4 space-y-4">
      {/* Кошелёк и Баланс */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2"><Wallet size={18}/> Приватный кошелёк</h2>
          <div className="flex items-center gap-2 text-xs">
             <span className="flex items-center gap-1 text-amber-400"><Coins size={14}/> {profile?.gold ?? 0}</span>
             <span className="flex items-center gap-1 text-cyan-400"><Gem size={14}/> {profile?.crystals ?? 0}</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900 p-4 text-center">
          <p className="text-xs text-slate-400 mb-1">Реальный баланс</p>
          <p className={`text-3xl font-mono font-bold ${realBalance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {realBalance} ₽
          </p>
          <div className="flex justify-center gap-4 mt-3 text-xs">
            <span className="text-emerald-400/80 flex items-center gap-1">
              <ArrowUpRight size={12}/> Доход: {totalIncome} ₽
            </span>
            <span className="text-red-400/80 flex items-center gap-1">
              <ArrowDownRight size={12}/> Расход: {totalExpense} ₽
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <Button fullWidth variant="secondary" className="bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30" onClick={() => setModalMode('income')}>
            <Plus size={16} /> Доход
          </Button>
          <Button fullWidth variant="danger" onClick={() => setModalMode('expense')}>
            <Plus size={16} /> Расход
          </Button>
        </div>
      </section>

      {/* Анти-импульс */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Lock size={16} /> Лимит импульсивных трат
        </h3>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900 mt-2">
          <div
            className={`h-full transition-all ${impulseOver ? 'bg-red-500' : 'bg-amber-500'}`}
            style={{ width: `${impulsePct}%` }}
          />
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Потрачено за неделю: {weekImpulse} ₽</span>
          <span className={impulseOver ? 'text-red-400 font-bold' : 'text-slate-400'}>Лимит: {weekLimit} ₽</span>
        </div>
        {impulseOver && (
          <p className="text-[10px] text-red-400 bg-red-950/30 p-2 rounded">
            Внимание: лимит превышен. В хардкор-режиме это снимает HP.
          </p>
        )}
      </section>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* История транзакций */}
      <section className="rounded-2xl bg-slate-800 p-4 space-y-3">
        <h3 className="flex items-center gap-2 font-semibold">
          <History size={16} /> История операций
        </h3>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {transactions.length === 0 && <p className="text-xs text-slate-500">Пока нет записей.</p>}
          {transactions.map(t => (
            <div key={t.id} className="flex items-center justify-between rounded-lg bg-slate-700/50 p-3 text-sm">
              <div className="flex flex-col">
                <span>{t.description || (t.category === 'income' ? 'Доход' : t.category === 'essentials' ? 'Необходимое' : 'Импульс')}</span>
                <span className="text-[10px] text-slate-400">{new Date(t.occurred_at).toLocaleDateString('ru-RU')}</span>
              </div>
              <span className={`font-mono ${t.category === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                {t.category === 'income' ? '+' : '-'}{t.amount_rub} ₽
              </span>
            </div>
          ))}
        </div>
      </section>

      {modalMode && (
        <AddTransactionModal 
          mode={modalMode}
          onClose={() => setModalMode(null)} 
          onSuccess={() => { load(); if(refresh) refresh(); }} 
        />
      )}
    </div>
  );
}

// Модалка добавления транзакции (Доход или Расход)
function AddTransactionModal({ mode, onClose, onSuccess }: { mode: 'income' | 'expense', onClose: () => void, onSuccess: () => void }) {
  const { profile } = useAuth();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'impulse' | 'essentials'>(mode === 'expense' ? 'impulse' : 'essentials');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const rub = parseInt(amount);
    if (!rub || rub <= 0) { setError('Введите сумму'); return; }
    if (!profile) return;

    setBusy(true);
    try {
      const finalCategory = mode === 'income' ? 'income' : category;
      const { error: dbErr } = await supabase.from('transactions').insert({
        profile_id: profile.id,
        amount_rub: rub,
        category: finalCategory,
        description: desc
      });
      if (dbErr) throw dbErr;
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Ошибка');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <div className="w-full rounded-t-2xl bg-slate-900 p-4 sm:max-w-md sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className={`text-lg font-semibold ${mode === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
            {mode === 'income' ? 'Добавить доход' : 'Добавить расход'}
          </h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>

        {mode === 'expense' && (
          <div className="flex gap-2 mb-3">
            <button onClick={() => setCategory('impulse')} className={`flex-1 py-2 rounded-lg text-xs flex justify-center items-center gap-1 ${category === 'impulse' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
              Импульсивная трата
            </button>
            <button onClick={() => setCategory('essentials')} className={`flex-1 py-2 rounded-lg text-xs flex justify-center items-center gap-1 ${category === 'essentials' ? 'bg-slate-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
              Необходимое (ЖКХ, еда)
            </button>
          </div>
        )}

        <input
          type="number"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          placeholder="Сумма в рублях"
          className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-amber-500"
        />
        <input
          value={desc}
          onChange={e => setDesc(e.target.value)}
          placeholder="Описание (опционально)"
          className="mb-3 w-full rounded-lg bg-slate-800 p-3 text-sm outline-none focus:ring-1 focus:ring-amber-500"
        />
        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
        <Button fullWidth loading={busy} onClick={submit}>Сохранить</Button>
      </div>
    </div>
  );
}