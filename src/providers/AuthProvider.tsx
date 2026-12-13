import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import WebApp from '@twa-dev/sdk';
import { supabase } from '../lib/supabase';
import { Profile } from '../lib/types';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signInWithTelegram: () => Promise<void>;
  signInFallback: (username: string, pin: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>(null!);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setProfile(null);
      return;
    }

    // 1. Пытаемся получить профиль. maybeSingle() вернет null, если его нет (без ошибки 406)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();

    if (existingProfile) {
      setProfile(existingProfile);
      return;
    }

    // 2. Если профиля нет (старый пользователь после сброса БД) — создаем его вручную
    const { data: newProfile, error: createError } = await supabase
      .from('profiles')
      .insert({
        id: session.user.id,
        username: session.user.user_metadata?.username || session.user.email?.split('@')[0] || 'Adventurer',
      })
      .select()
      .single();

    if (createError) {
      console.error("Не удалось создать профиль:", createError);
      // Если профиль уже создан параллельным запросом, пробуем прочитать его снова
      const { data: retryProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      if (retryProfile) setProfile(retryProfile);
    } else {
      setProfile(newProfile);
      // Создаем стартовые статы для нового профиля
      await supabase.from('stats').insert({ profile_id: session.user.id });
    }
  }, []);

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await fetchProfile();
      } else {
        const tgUser = WebApp.initDataUnsafe?.user;
        if (tgUser) {
          await signInWithTelegram();
        }
      }
      setLoading(false);
    }
    void init();
  }, [fetchProfile]);

  async function signInWithTelegram() {
    const tgUser = WebApp.initDataUnsafe.user;
    if (!tgUser) throw new Error('No Telegram user');
    const email = `tg_${tgUser.id}@arc.local`;
    const password = `tg_${tgUser.id}_secret`;
    let { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      await supabase.auth.signUp({ email, password, options: { data: { username: tgUser.first_name || tgUser.username || `Hero_${tgUser.id}` } } });
      await supabase.auth.signInWithPassword({ email, password });
    }
    await fetchProfile();
  }

  async function signInFallback(username: string, pin: string) {
    const email = `${username}@arc.local`;
    let { error } = await supabase.auth.signInWithPassword({ email, password: pin });
    if (error) {
      await supabase.auth.signUp({ email, password: pin, options: { data: { username } } });
      await supabase.auth.signInWithPassword({ email, password: pin });
    }
    await fetchProfile();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  return (
    <AuthContext.Provider value={{ profile, loading, signInWithTelegram, signInFallback, signOut, refresh: fetchProfile }}>
      {children}
    </AuthContext.Provider>
  );
}