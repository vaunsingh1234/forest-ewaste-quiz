import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const runNativeHaptic = async (action) => {
  if (!Capacitor.isNativePlatform()) return;
  try { await action(); } catch { /* Haptics are optional hardware feedback. */ }
};

export const tapHaptic = () => runNativeHaptic(() => Haptics.impact({ style: ImpactStyle.Light }));
export const successHaptic = () => runNativeHaptic(() => Haptics.notification({ type: NotificationType.Success }));
export const warningHaptic = () => runNativeHaptic(() => Haptics.notification({ type: NotificationType.Warning }));
