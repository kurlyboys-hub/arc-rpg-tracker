// src/components/shared/Onboarding.tsx
import { useState } from 'react';
import { useAuth } from '../../providers/AuthProvider';
import { supabase } from '../../lib/supabase';
import { Mode, Rhythm, Motivation } from '../../lib/types';
import { Button } from '../ui/Button';

export function Onboarding() {
  const { profile } = useAuth();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode>('solo');
  const [rhythm, setRhythm] = useState<Rhythm>('5_2');
  const [motivation, setMotivation] = useState<Motivation>('soft');
  const [roomCode, setRoomCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function resolveRoomId(): Promise<string | null> {
    if (!profile) return null;

    const trimmedCode = roomCode.trim().toUpperCase();
    if (mode === 'coop' && trimmedCode) {
      const { data: existingRoom, error } = await supabase
        .from('rooms')
        .select('id')
        .eq('code', trimmedCode)
        .maybeSingle();

      if (error || !existingRoom) {
        throw new Error('Комната с таким кодом не найдена. Проверь код или оставь поле пустым для создания новой.');
      }
      return existingRoom.id;
    }

    const generatedCode = `ARC-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { data: createdRoom, error: createError } = await supabase
      .from('rooms')
      .insert({
        code: generatedCode,
        owner_id: profile.id,
      })
      .select('id')
      .single();

    if (createError) {
      throw new Error(createError.message);
    }

    return createdRoom?.id ?? null;
  }

  async function completeOnboarding() {
    if (!profile) return;
    setSaving(true);
    setErrorMsg(null);

    try {
      const roomId = await resolveRoomId();
      const dayReset = rhythm === 'night' ? 4 : 0;

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          mode,
          rhythm,
          motivation,
          room_id: roomId,
          day_reset_hour: dayReset,
          onboarding_completed: true,
        })
        .eq('id', profile.id);

      if (profileError) throw new Error(profileError.message);

      const starterQuests = [
        { title: 'Утренняя зарядка', stat_branch: 'endurance' as const, gold_reward: 10 },
        { title: 'Чтение 20 минут', stat_branch: 'intellect' as const, gold_reward: 10 },
        { title: 'План на день', stat_branch: 'will' as const, gold_reward: 10 },
        { title: 'Записать траты', stat_branch: 'treasury' as const, gold_reward: 10 },
      ];

      await supabase.from('quests').insert(
        starterQuests.map(q => ({
          ...q,
          profile_id: profile.id,
          room_id: roomId,
          type: 'daily' as const,
          due_date: new Date().toISOString().split('T')[0],
        }))
      );

      window.location.reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось завершить настройку');
      setSaving(false);
    }
  }

  if (step === 0) {
    return (
      <div className="p-6 space-y-4 max-w-md mx-auto">
        <h2 className="text-xl font-bold">Режим похода</h2>
        <button
          type="button"
          onClick={() => setMode('solo')}
          className={`w-full p-4 rounded-xl border text-left ${mode === 'solo' ? 'border-amber-500 bg-slate-900' : 'border-slate-700 bg-slate-900/50'}`}
        >
          Соло-поход
        </button>
        <button
          type="button"
          onClick={() => setMode('coop')}
          className={`w-full p-4 rounded-xl border text-left ${mode === 'coop' ? 'border-amber-500 bg-slate-900' : 'border-slate-700 bg-slate-900/50'}`}
        >
          Кооп на двоих
        </button>
        {mode === 'coop' && (
          <div className="space-y-2">
            <p className="text-sm text-slate-400">Оставь пустым, чтобы создать новую комнату, или введи код партнёра:</p>
            <input
              placeholder="Например, ARC-7X2K"
              value={roomCode}
              onChange={e => setRoomCode(e.target.value)}
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-slate-100"
            />
          </div>
        )}
        <Button onClick={() => setStep(1)} fullWidth>Далее</Button>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="p-6 space-y-4 max-w-md mx-auto">
        <h2 className="text-xl font-bold">Ритм жизни</h2>
        {[
          { key: '5_2' as const, label: 'График 5/2' },
          { key: 'shift' as const, label: 'Сменный график (2/2 или 3/3)' },
          { key: 'night' as const, label: 'Ночной режим (сброс в 04:00)' },
        ].map(r => (
          <button
            type="button"
            key={r.key}
            onClick={() => setRhythm(r.key)}
            className={`w-full p-4 rounded-xl border text-left ${rhythm === r.key ? 'border-amber-500 bg-slate-900' : 'border-slate-700 bg-slate-900/50'}`}
          >
            {r.label}
          </button>
        ))}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setStep(0)}>Назад</Button>
          <Button onClick={() => setStep(2)} fullWidth>Далее</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 max-w-md mx-auto">
      <h2 className="text-xl font-bold">Мотивация</h2>
      <button
        type="button"
        onClick={() => setMotivation('soft')}
        className={`w-full p-4 rounded-xl border text-left ${motivation === 'soft' ? 'border-amber-500 bg-slate-900' : 'border-slate-700 bg-slate-900/50'}`}
      >
        Мягкий без штрафов
      </button>
      <button
        type="button"
        onClick={() => setMotivation('hardcore')}
        className={`w-full p-4 rounded-xl border text-left ${motivation === 'hardcore' ? 'border-amber-500 bg-slate-900' : 'border-slate-700 bg-slate-900/50'}`}
      >
        Хардкор с уроном по HP
      </button>
      {errorMsg && <p className="text-sm text-red-400">{errorMsg}</p>}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => setStep(1)}>Назад</Button>
        <Button onClick={completeOnboarding} loading={saving} fullWidth>Начать поход</Button>
      </div>
    </div>
  );
}