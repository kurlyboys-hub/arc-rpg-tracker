import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Profile } from '../lib/types';

declare global { interface Window { Telegram?: { WebApp: any; }; } }

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  authError: string | null;
  tgDebugInfo: string;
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [tgDebugInfo, setTgDebugInfo] = useState<string>("Проверка Telegram...");

  const fetchProfile = useCallback(async (userId?: string) => {
    try {
      const uid = userId || (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) { setProfile(null); return; }

      const { data: existingProfile, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (error) throw new Error("Ошибка БД: " + error.message);

      if (existingProfile) { setProfile(existingProfile); return; }

      const { data: newProfile } = await supabase.from('profiles').insert({ id: uid, username: 'Hero_' + uid.slice(0, 4) }).select().single();
      if (newProfile) {
        setProfile(newProfile);
        await supabase.from('stats').insert({ profile_id: uid });
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  }, []);

  useEffect(() => {
    let profileSubscription: any;

    async function init() {
      try {
        const tg = window.Telegram?.WebApp;
        if (!tg) {
          setTgDebugInfo("Telegram: СКРИПТ НЕ ЗАГРУЖЕН");
          setLoading(false);
          return;
        }

        tg.ready();
        tg.expand();

        const tgUser = tg.initDataUnsafe?.user;
        if (tgUser) setTgDebugInfo(`Telegram: OK (ID: ${tgUser.id})`);

        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          await fetchProfile();
          
          // ВКЛЮЧАЕМ РЕАЛТАЙМ ДЛЯ ПРОФИЛЯ
          profileSubscription = supabase
            .channel('profile-changes')
            .on('postgres_changes', { 
              event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${session.user.id}` 
            }, (payload) => {
              setProfile(payload.new as Profile); // Мгновенно обновляем UI
            })
            .subscribe();

        } else if (tgUser) {
          await signInWithTelegram();
        }
      } catch (err: any) {
        setAuthError(err.message);
      } finally {
        setLoading(false);
      }
    }
    void init();

    return () => {
      if (profileSubscription) supabase.removeChannel(profileSubscription);
    };
  }, [fetchProfile]);

  // ... (Остальные функции signInWithTelegram, signInFallback, signOut остаются без изменений из прошлого файла) ...
  async function signInWithTelegram() {
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (!tgUser) return;
    const email = `tg_${tgUser.id}@arc.local`;
    const password = `tg_${tgUser.id}_secret`;
    let { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      await supabase.auth.signUp({ email, password, options: { data: { username: tgUser.first_name || tgUser.username } } });
      const { data: retryData } = await supabase.auth.signInWithPassword({ email, password });
      authData = retryData;
    }
    if (authData?.user) await fetchProfile(authData.user.id);
  }

  async function signInFallback(username: string, pin: string) {
    const email = `${username}@arc.local`;
    const password = pin;
    setAuthError(null);
    let { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      await supabase.auth.signUp({ email, password, options: { data: { username } } });
      await supabase.auth.signInWithPassword({ email, password });
    }
    await fetchProfile();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  return (
    <AuthContext.Provider value={{ profile, loading, authError, tgDebugInfo, signInWithTelegram, signInFallback, signOut, refresh: () => fetchProfile() }}>
      {children}
    </AuthContext.Provider>
  );
}