import { useEffect, useState } from 'react';
import WebApp from '@twa-dev/sdk';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

export function useTelegram() {
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [isTelegram, setIsTelegram] = useState(false);
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const data = WebApp.initDataUnsafe;
    if (data?.user) {
      setIsTelegram(true);
      setUser(data.user);
      setColorScheme(WebApp.colorScheme);
      WebApp.ready();
      WebApp.expand();
    }
  }, []);

  return { user, isTelegram, colorScheme, webApp: WebApp };
}