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

  const fetchProfile = useCallback(async (userId?: string) => {
    const uid = userId || (await supabase.auth.getSession()).data.session?.user.id;
    
    if (!uid) {
      setProfile(null);
      return;
    }

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (existingProfile) {
      setProfile(existingProfile);
      return;
    }

    // Если профиля нет — создаем (для старых пользователей)
    const { data: newProfile } = await supabase
      .from('profiles')
      .insert({ id: uid, username: 'Hero_' + uid.slice(0, 4) })
      .select()
      .single();

    if (newProfile) {
      setProfile(newProfile);
      await supabase.from('stats').insert({ profile_id: uid });
    }
  }, []);

  useEffect(() => {
    async function init() {
      // 1. Инициализируем Telegram SDK
      WebApp.ready();
      WebApp.expand();

      const tgUser = WebApp.initDataUnsafe?.user;
      console.log("Telegram User Data:", tgUser); // <-- Смотри сюда в консоли браузера!

      // 2. Проверяем наличие сессии Supabase
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        await fetchProfile();
      } else if (tgUser) {
        // 3. Если есть юзер в ТГ, но нет сессии — логиним
        await signInWithTelegram();
      }
      
      setLoading(false);
    }
    void init();
  }, [fetchProfile]);

  async function signInWithTelegram() {
    const tgUser = WebApp.initDataUnsafe.user;
    if (!tgUser) {
      console.warn("Нет данных от Telegram. Открыто в браузере?");
      return;
    }

    const email = `tg_${tgUser.id}@arc.local`;
    const password = `tg_${tgUser.id}_secret`;

    let { error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error) {
      // Если аккаунта нет — регистрируем
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: tgUser.first_name || tgUser.username || `Hero_${tgUser.id}` } },
      });
      if (signUpError) {
        console.error("Ошибка регистрации:", signUpError);
        return;
      }
      await supabase.auth.signInWithPassword({ email, password });
    }
    
    await fetchProfile();
  }

  async function signInFallback(username: string, pin: string) {
    const email = `${username}@arc.local`;
    const password = pin;

    let { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const { error: signUpError } = await supabase.auth.signUp({
        email, password, options: { data: { username } },
      });
      if (signUpError) throw signUpError;
      await supabase.auth.signInWithPassword({ email, password });
    }
    await fetchProfile();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  return (
    <AuthContext.Provider value={{ profile, loading, signInWithTelegram, signInFallback, signOut, refresh: () => fetchProfile() }}>
      {children}
    </AuthContext.Provider>
  );
}