import { Capacitor } from '@capacitor/core';

/** true quando roda dentro do app Android (APK). */
export const isNative = Capacitor.isNativePlatform();

/** Abre um link fora do app (Google Maps, OpenStreetMap…). No APK, a navegação externa vai para o app do sistema. */
export function openExternal(url: string) {
  if (isNative) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}
