import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { Button } from '../../components/ui/Button';
import { X, Image as ImageIcon, Coins, Gem, ShieldAlert, Fingerprint } from 'lucide-react';

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const { profile } = useAuth();
  const [assets, setAssets] = useState<{ id: string; key: string; url: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAssets = useCallback(async () => {
    const { data } = await supabase.from('assets').select('id, key, url');
    setAssets(data ?? []);
  }, []);

  useEffect(() => { void loadAssets(); }, [loadAssets]);

  async function updateAssetUrl(id: string, url: string) {
    setBusy(id);
    try {
      await supabase.from('assets').update({ url }).eq('id', id);
      setMsg('Картинка обновлена!');
      setTimeout(() => setMsg(null), 2000);
    } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  }

  async function giveCheat(type: 'gold' | 'crystals') {
    setBusy(type);
    try {
      const rpcName = type === 'gold' ? 'increment_gold' : 'increment_crystals';
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.rpc(rpcName, { user_id: user.id, amount: 1000 });
      setMsg(`+1000 ${type === 'gold' ? 'золота' : 'кристаллов'}!`);
      setTimeout(() => setMsg(null), 2000);
    } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end bg-black/80 sm:items-center sm:justify-center">
      <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-slate-900 border-t border-red-900 p-4 sm:max-w-md sm:rounded-2xl sm:border">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-red-500 flex items-center gap-2"><ShieldAlert size={20} /> Админ-панель</h2>
          <button onClick={onClose}><X size={24} className="text-slate-400" /></button>
        </div>

        {msg && <div className="mb-3 rounded bg-emerald-900/50 p-2 text-xs text-emerald-300">{msg}</div>}
        {error && <div className="mb-3 rounded bg-red-900/50 p-2 text-xs text-red-300">{error}</div>}

        <section className="mb-6 space-y-2 rounded-lg bg-slate-950 p-3 border border-slate-800">
          <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><Fingerprint size={16} /> Скрытый ID</h3>
          <div className="text-[10px] text-slate-400 font-mono break-all">
            <p>UUID: {profile?.id || '...'}</p>
            <p>Telegram ID: {profile?.telegram_id || 'Не привязан'}</p>
          </div>
        </section>

        <section className="mb-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-300">Выдача валюты</h3>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 text-amber-400" onClick={() => giveCheat('gold')} loading={busy === 'gold'}><Coins size={16} /> +1000</Button>
            <Button variant="secondary" className="flex-1 text-cyan-400" onClick={() => giveCheat('crystals')} loading={busy === 'crystals'}><Gem size={16} /> +1000</Button>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><ImageIcon size={16} /> Картинки</h3>
          <div className="space-y-3">
            {assets.map(a => (
              <div key={a.id} className="rounded-lg bg-slate-800 p-3">
                <label className="text-xs text-slate-400 font-mono mb-1 block">{a.key}</label>
                <input type="url" defaultValue={a.url} onBlur={(e) => updateAssetUrl(a.id, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') updateAssetUrl(a.id, e.currentTarget.value); }} className="w-full rounded bg-slate-900 p-2 text-xs text-slate-200 outline-none" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}