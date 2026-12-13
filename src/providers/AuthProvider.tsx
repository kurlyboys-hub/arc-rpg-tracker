import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import WebApp from '@twa-dev/sdk';
import { supabase } from '../lib/supabase';
import { Profile } from '../lib/types';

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

      const { data: newProfile, error: createError } = await supabase.from('profiles').insert({ id: uid, username: 'Hero_' + uid.slice(0, 4) }).select().single();
      if (createError) throw new Error("Ошибка создания профиля: " + createError.message);
      
      if (newProfile) {
        setProfile(newProfile);
        await supabase.from('stats').insert({ profile_id: uid });
      }
    } catch (err: any) {
      console.error("fetchProfile error:", err);
      setAuthError(err.message);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        WebApp.ready();
        WebApp.expand();

        const tgUser = WebApp.initDataUnsafe?.user;
        if (tgUser) {
          setTgDebugInfo(`Telegram: OK (ID: ${tgUser.id})`);
        } else {
          setTgDebugInfo(`Telegram: НЕТ ДАННЫХ (Браузер?)`);
        }

        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw new Error("Ошибка сессии Supabase: " + error.message);
        
        if (session) {
          await fetchProfile();
        } else if (tgUser) {
          await signInWithTelegram();
        }
      } catch (err: any) {
        console.error("Init error:", err);
        setAuthError(err.message);
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, [fetchProfile]);

  async function signInWithTelegram() {
    const tgUser = WebApp.initDataUnsafe.user;
    if (!tgUser) return;

    const email = `tg_${tgUser.id}@arc.local`;
    const password = `tg_${tgUser.id}_secret`;

    let { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error) {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: tgUser.first_name || tgUser.username || `Hero_${tgUser.id}` } },
      });
      
      if (signUpError) throw new Error("Ошибка регистрации: " + signUpError.message);

      const { data: retryData, error: retryError } = await supabase.auth.signInWithPassword({ email, password });
      if (retryError) throw new Error("Ошибка входа: " + retryError.message);
      authData = retryData;
    }
    
    if (authData?.user) {
      await fetchProfile(authData.user.id);
    }
  }

  async function signInFallback(username: string, pin: string) {
    const email = `${username}@arc.local`;
    const password = pin;
    setAuthError(null);

    let { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const { error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
      if (signUpError) throw new Error(signUpError.message);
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