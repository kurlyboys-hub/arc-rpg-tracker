import { useEffect, useRef } from 'react';
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type Handlers<T extends object> = { // <--- ИСПРАВЛЕНО ЗДЕСЬ
  onInsert?: (row: T) => void;
  onUpdate?: (row: T, old: Partial<T>) => void;
  onDelete?: (old: Partial<T>) => void;
};

export function useRealtime<T extends object>( // <--- ИСПРАВЛЕНО ЗДЕСЬ
  table: string,
  filter: string | undefined,
  handlers: Handlers<T>
) {
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const channelName = `rt-${table}-${filter ?? 'all'}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
        (payload: RealtimePostgresChangesPayload<T>) => {
          if (payload.eventType === 'INSERT') {
            handlersRef.current.onInsert?.(payload.new as T);
          } else if (payload.eventType === 'UPDATE') {
            handlersRef.current.onUpdate?.(payload.new as T, payload.old as Partial<T>);
          } else if (payload.eventType === 'DELETE') {
            handlersRef.current.onDelete?.(payload.old as Partial<T>);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [table, filter]);
}