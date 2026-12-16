let swRegistration: ServiceWorkerRegistration | null = null;

export async function initDeviceNotifications(): Promise<void> {
  if (typeof window === 'undefined') return;
  if ('serviceWorker' in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register('/sw.js');
    } catch {
      // Service worker optional
    }
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestDeviceNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Audio playback blocked before interaction
  }
}

export async function sendDeviceNotification(params: {
  title: string;
  body: string;
  tag?: string;
  onFallbackToast?: (message: string) => void;
}): Promise<void> {
  const { title, body, tag, onFallbackToast } = params;
  playNotificationChime();
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([160, 80, 160]);
    } catch {
      // ignore
    }
  }

  if (onFallbackToast) {
    onFallbackToast(`${title}: ${body}`);
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    icon: '/assets/images/pabili_icon_art.jpg',
    badge: '/assets/images/pabili_icon_art.jpg',
    tag: tag || `pabili_${Date.now()}`,
  };

  try {
    if (!swRegistration && 'serviceWorker' in navigator) {
      swRegistration = await navigator.serviceWorker.ready;
    }
    if (swRegistration && 'showNotification' in swRegistration) {
      await swRegistration.showNotification(title, options);
      return;
    }
  } catch {
    // Fallback to Window Notification
  }

  try {
    new Notification(title, options);
  } catch {
    // Mobile Chrome blocks window Notification constructor if SW failed; toast already fired
  }
}
