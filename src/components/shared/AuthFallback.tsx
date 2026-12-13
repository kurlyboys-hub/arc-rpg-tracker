import { FormEvent, useState } from 'react';
import { Shield, User, KeyRound, Bug } from 'lucide-react';
import { useAuth } from '../../providers/AuthProvider';
import { Button } from '../ui/Button';

export function AuthFallback() {
  const { signInFallback, authError, tgDebugInfo } = useAuth();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim() || pin.length < 4) {
      setError('Ник обязателен, PIN — не короче 4 символов');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signInFallback(username.trim(), pin);
    } catch (err: any) {
      setError(err.message || 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div className="mb-6 flex flex-col items-center gap-3">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700">
          <Shield size={32} className="text-slate-900" />
        </div>
        <h1 className="text-xl font-bold">ARC RPG Tracker</h1>
      </div>

      {/* ОТЛАДОЧНАЯ ПАНЕЛЬ */}
      <div className="mb-4 w-full max-w-sm rounded-xl border border-slate-700 bg-slate-800 p-3 text-xs font-mono">
        <p className="flex items-center gap-2 text-slate-400 mb-1">
          <Bug size={14} /> Отладка:
        </p>
        <p className={tgDebugInfo.includes('OK') ? 'text-emerald-400' : 'text-red-400'}>
          {tgDebugInfo}
        </p>
        {authError && (
          <p className="mt-2 text-red-400 break-words border-t border-slate-700 pt-2">
            Ошибка: {authError}
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-3">
        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-xs text-slate-400">
            <User size={12} /> Ник (Fallback)
          </span>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-slate-100 outline-none focus:border-amber-500"
            placeholder="adventurer"
          />
        </label>

        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-xs text-slate-400">
            <KeyRound size={12} /> PIN
          </span>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={e => setPin(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-slate-100 outline-none focus:border-amber-500"
            placeholder="1234"
          />
        </label>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <Button type="submit" loading={loading} fullWidth>
          Войти
        </Button>
      </form>
    </div>
  );
}