import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type GeoStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';
interface GeoCtx {
  status: GeoStatus;
  position: { lat: number; lng: number; accuracy: number } | null;
  error: string | null;
  request(): void;
}

const Ctx = createContext<GeoCtx>(null!);
export const useGeo = () => useContext(Ctx);

/**
 * Localização real do dispositivo. Nunca simulada: só é lida depois que o
 * usuário toca em "Ativar localização" e o navegador concede a permissão.
 */
export function GeoProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<GeoStatus>(() => ('geolocation' in navigator ? 'idle' : 'unavailable'));
  const [position, setPosition] = useState<GeoCtx['position']>(null);
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);

  const start = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return;
    }
    if (watchId.current !== null) return;
    setStatus((s) => (s === 'granted' ? s : 'requesting'));
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        setStatus('granted');
        setError(null);
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
      },
      (e) => {
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
        if (e.code === e.PERMISSION_DENIED) {
          setStatus('denied');
          setError('Permissão de localização negada. Libere nas configurações do navegador.');
        } else {
          setStatus('idle');
          setError('Não foi possível obter sua localização agora.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    );
  }, []);

  // Se a permissão já foi concedida antes, retoma automaticamente (sem novo pedido).
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((p) => {
        if (cancelled) return;
        if (p.state === 'granted') start();
        if (p.state === 'denied') setStatus('denied');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    };
  }, [start]);

  return <Ctx.Provider value={{ status, position, error, request: start }}>{children}</Ctx.Provider>;
}
