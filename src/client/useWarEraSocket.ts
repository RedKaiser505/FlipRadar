import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BattleStrike,
  Commander,
  DevicePlatform,
  ServerEvent,
  WorldSnapshot,
} from '../shared/types';
import { soundFX } from './audio';

const STORAGE_KEY = 'warera_commander_id';

export interface ToastNotice {
  id: string;
  level: 'info' | 'success' | 'error';
  message: string;
}

function detectDevicePlatform(): DevicePlatform {
  if (typeof window === 'undefined') return 'desktop';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  return window.innerWidth < 768 || coarse ? 'mobile' : 'desktop';
}

export function useWarEraSocket() {
  const [world, setWorld] = useState<WorldSnapshot | null>(null);
  const [commander, setCommander] = useState<Commander | null>(null);
  const [connected, setConnected] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [lastStrike, setLastStrike] = useState<{ battleId: string; strike: BattleStrike } | null>(null);
  const [device, setDevice] = useState<DevicePlatform>(detectDevicePlatform);

  const wsRef = useRef<WebSocket | null>(null);
  const commanderIdRef = useRef<string | null>(
    typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
  );
  const reconnectTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((level: 'info' | 'success' | 'error', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, level, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    const onResize = () => setDevice(detectDevicePlatform());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      const savedId = commanderIdRef.current;
      if (savedId) {
        ws.send(JSON.stringify({ type: 'auth', commanderId: savedId, device: detectDevicePlatform() }));
      }
      setAuthChecked(true);
    };

    ws.onmessage = (ev) => {
      let event: ServerEvent;
      try {
        event = JSON.parse(ev.data as string) as ServerEvent;
      } catch {
        return;
      }

      if (event.type === 'world:snapshot') {
        setWorld(event.snapshot);
      } else if (event.type === 'commander:self') {
        setCommander(event.commander);
        commanderIdRef.current = event.commander.id;
        localStorage.setItem(STORAGE_KEY, event.commander.id);
      } else if (event.type === 'presence:update') {
        setWorld((prev) => (prev ? { ...prev, onlineCommanders: event.onlineCommanders } : prev));
      } else if (event.type === 'chat:message') {
        setWorld((prev) =>
          prev
            ? {
                ...prev,
                chatMessages: prev.chatMessages.some((m) => m.id === event.message.id)
                  ? prev.chatMessages
                  : [...prev.chatMessages.slice(-59), event.message],
              }
            : prev
        );
      } else if (event.type === 'battle:strike') {
        setLastStrike({ battleId: event.battleId, strike: event.strike });
        setWorld((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            regions: prev.regions.map((r) =>
              r.activeBattleId === event.battleId ? { ...r, fortification: event.fortification } : r
            ),
            battles: prev.battles.map((b) =>
              b.id === event.battleId
                ? {
                    ...b,
                    progress: event.progress,
                    attackerDamage: event.attackerDamage,
                    defenderDamage: event.defenderDamage,
                    recentStrikes: [
                      event.strike,
                      ...b.recentStrikes.filter((s) => s.id !== event.strike.id),
                    ].slice(0, 25),
                  }
                : b
            ),
          };
        });
      } else if (event.type === 'battle:updated') {
        setWorld((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            battles: prev.battles.map((b) => (b.id === event.battle.id ? event.battle : b)),
          };
        });
      } else if (event.type === 'battle:ended') {
        soundFX.chime();
        pushToast(
          'info',
          event.captured
            ? `Territory captured! Region ${event.regionId.replace('_', ' ')} changed hands.`
            : `Defense held! Region ${event.regionId.replace('_', ' ')} repelled the invasion.`
        );
      } else if (event.type === 'toast') {
        pushToast(event.level, event.message);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(connect, 1800);
    };
  }, [pushToast]);

  useEffect(() => {
    // Hydrate saved commander immediately via REST while WS connects
    const savedId = localStorage.getItem(STORAGE_KEY);
    if (savedId) {
      fetch(`/api/commander/${encodeURIComponent(savedId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.commander) {
            setCommander(data.commander);
            commanderIdRef.current = data.commander.id;
          } else {
            localStorage.removeItem(STORAGE_KEY);
            commanderIdRef.current = null;
          }
        })
        .catch(() => undefined)
        .finally(() => setAuthChecked(true));
    } else {
      setAuthChecked(true);
    }

    connect();
    return () => {
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  // Passive client-side energy timer aligned with server 4s tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setCommander((prev) => {
        if (!prev || prev.energy >= prev.maxEnergy) return prev;
        return { ...prev, energy: Math.min(prev.maxEnergy, prev.energy + 1) };
      });
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  const sendAction = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      pushToast('error', 'Reconnecting to Command Server...');
      return;
    }
    ws.send(JSON.stringify(payload));
  }, [pushToast]);

  const createCommander = useCallback(
    async (name: string, nationId: string) => {
      const res = await fetch('/api/commander/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, nationId, device }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to enlist commander');
      setCommander(data.commander);
      commanderIdRef.current = data.commander.id;
      localStorage.setItem(STORAGE_KEY, data.commander.id);
      sendAction({ type: 'auth', commanderId: data.commander.id, device });
      soundFX.chime();
      return data.commander as Commander;
    },
    [device, sendAction]
  );

  const syncCommander = useCallback(
    async (syncCode: string) => {
      const res = await fetch('/api/commander/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncCode, device }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid Sync Code');
      setCommander(data.commander);
      commanderIdRef.current = data.commander.id;
      localStorage.setItem(STORAGE_KEY, data.commander.id);
      sendAction({ type: 'auth', commanderId: data.commander.id, device });
      soundFX.chime();
      pushToast('success', `Synced Commander ${data.commander.name} to this ${device} device.`);
      return data.commander as Commander;
    },
    [device, pushToast, sendAction]
  );

  const logoutLocal = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    commanderIdRef.current = null;
    setCommander(null);
  }, []);

  return {
    world,
    commander,
    connected,
    authChecked,
    device,
    toasts,
    lastStrike,
    sendAction,
    createCommander,
    syncCommander,
    logoutLocal,
    pushToast,
  };
}
