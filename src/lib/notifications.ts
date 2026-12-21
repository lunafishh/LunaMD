export interface NotificationSettings {
  enabled: boolean;
  dailyReminder: boolean;
  dailyTime: string;
  birthdayAlerts: boolean;
  birthdayTime: string;
  tasksReminder: boolean;
  tasksTime: string;
  lastDailySentDate?: string;
  lastBirthdaySentDate?: string;
  lastTasksSentDate?: string;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  dailyReminder: true,
  dailyTime: '09:00',
  birthdayAlerts: true,
  birthdayTime: '08:30',
  tasksReminder: true,
  tasksTime: '18:00',
};

export function sanitizeNotificationSettings(raw: unknown): NotificationSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const obj = raw as Partial<NotificationSettings>;
  const validTime = (val: unknown, fallback: string): string =>
    typeof val === 'string' && /^\d{2}:\d{2}$/.test(val) ? val : fallback;

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : false,
    dailyReminder: typeof obj.dailyReminder === 'boolean' ? obj.dailyReminder : true,
    dailyTime: validTime(obj.dailyTime, DEFAULT_NOTIFICATION_SETTINGS.dailyTime),
    birthdayAlerts: typeof obj.birthdayAlerts === 'boolean' ? obj.birthdayAlerts : true,
    birthdayTime: validTime(obj.birthdayTime, DEFAULT_NOTIFICATION_SETTINGS.birthdayTime),
    tasksReminder: typeof obj.tasksReminder === 'boolean' ? obj.tasksReminder : true,
    tasksTime: validTime(obj.tasksTime, DEFAULT_NOTIFICATION_SETTINGS.tasksTime),
    ...(typeof obj.lastDailySentDate === 'string' ? { lastDailySentDate: obj.lastDailySentDate } : {}),
    ...(typeof obj.lastBirthdaySentDate === 'string'
      ? { lastBirthdaySentDate: obj.lastBirthdaySentDate }
      : {}),
    ...(typeof obj.lastTasksSentDate === 'string' ? { lastTasksSentDate: obj.lastTasksSentDate } : {}),
  };
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendLocalNotification(
  title: string,
  body: string,
  tag: string,
  dateKey?: string
): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return false;

  const targetUrl = dateKey ? `./?date=${encodeURIComponent(dateKey)}` : './';
  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    tag,
    icon: './pwa-192x192.png',
    badge: './pwa-192x192.png',
    vibrate: [120, 60, 120],
    data: { url: targetUrl },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    const n = new Notification(title, {
      body: options.body,
      tag: options.tag,
      icon: options.icon,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function currentHHMM(now: Date = new Date()): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}
