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
    try {
      const uid = userId || (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) {
        setProfile(null);
        return;
      }

      const { data: existingProfile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      if (error) console.error("Ошибка загрузки профиля:", error);

      if (existingProfile) {
        setProfile(existingProfile);
        return;
      }

      // Если профиля нет — создаем (для старых пользователей)
      const { data: newProfile, error: createError } = await supabase
        .from('profiles')
        .insert({ id: uid, username: 'Hero_' + uid.slice(0, 4) })
        .select()
        .single();

      if (createError) console.error("Ошибка создания профиля:", createError);

      if (newProfile) {
        setProfile(newProfile);
        await supabase.from('stats').insert({ profile_id: uid });
      }
    } catch (err) {
      console.error("Критическая ошибка в fetchProfile:", err);
    }
  }, []);

  useEffect(() => {
    async function init() {
      console.log("Запуск инициализации...");
      
      try {
        WebApp.ready();
        WebApp.expand();

        const tgUser = WebApp.initDataUnsafe?.user;
        console.log("Telegram User:", tgUser);

        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) console.error("Ошибка Supabase сессии:", error);
        
        if (session) {
          console.log("Есть активная сессия Supabase");
          await fetchProfile();
        } else if (tgUser) {
          console.log("Сессии нет, но есть Telegram User. Пробуем войти...");
          await signInWithTelegram();
        } else {
          console.log("Нет ни сессии, ни Telegram User. Показываем форму входа.");
        }
      } catch (err) {
        console.error("Ошибка при инициализации:", err);
      } finally {
        setLoading(false); // <-- ЭТО ГЛАВНОЕ! Выключаем загрузку при любом исходе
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
      console.log("Пользователь не найден, регистрируем нового...");
      // Убрали data: signUpData отсюда
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: tgUser.first_name || tgUser.username || `Hero_${tgUser.id}` } },
      });
      
      if (signUpError) {
        console.error("Ошибка регистрации:", signUpError);
        return;
      }

      // Повторный вход после регистрации
      const { data: retryData, error: retryError } = await supabase.auth.signInWithPassword({ email, password });
      if (retryError) {
        console.error("Ошибка входа после регистрации:", retryError);
        return;
      }
      authData = retryData;
    }
    
    if (authData?.user) {
      console.log("Успешный вход, грузим профиль...");
      await fetchProfile(authData.user.id);
    }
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