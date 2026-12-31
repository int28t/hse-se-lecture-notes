type Callback<T> = (error: unknown, result: T) => void;
export type Cloud = {
  getKeys(cb: Callback<string[]>): void;
  getItems(keys: string[], cb: Callback<Record<string, string>>): void;
  setItem(key: string, value: string, cb: Callback<boolean>): void;
};
type WebApp = {
  initDataUnsafe: { start_param?: string; user?: { id: number } };
  colorScheme: "light" | "dark";
  isVersionAtLeast(version: string): boolean;
  ready(): void;
  onEvent(event: string, handler: () => void): void;
  offEvent(event: string, handler: () => void): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
  HapticFeedback: { selectionChanged(): void };
  CloudStorage: Cloud;
};
declare global {
  interface Window {
    Telegram?: { WebApp: WebApp };
  }
}
export let tg: WebApp | undefined;
export let launch: string | null = null;
export async function connect() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const fresh = hash.has("tgWebAppVersion");
  let resume = false;
  try {
    resume = sessionStorage.getItem("notes-mini") === "1";
  } catch {}
  if (!fresh && !resume && !window.Telegram?.WebApp) return;
  if (!window.Telegram?.WebApp)
    await new Promise<void>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://telegram.org/js/telegram-web-app.js?65";
      const done = () => resolve();
      script.onload = script.onerror = done;
      document.head.append(script);
      setTimeout(done, 3500);
    });
  tg = window.Telegram?.WebApp;
  if (fresh) {
    const url = new URL(location.href);
    launch =
      hash.get("tgWebAppStartParam") ??
      url.searchParams.get("tgWebAppStartParam") ??
      tg?.initDataUnsafe.start_param ??
      null;
    url.searchParams.delete("tgWebAppStartParam");
    url.hash = "";
    history.replaceState(null, "", url);
  }
  if (tg)
    try {
      sessionStorage.setItem("notes-mini", "1");
    } catch {}
}
export function haptic() {
  if (tg?.isVersionAtLeast("6.1")) tg.HapticFeedback.selectionChanged();
}
export function backButton(handler?: () => void) {
  if (!tg?.isVersionAtLeast("6.1")) return;
  const back = tg.BackButton;
  if (!handler) {
    back.hide();
    return;
  }
  back.onClick(handler);
  back.show();
  return () => back.offClick(handler);
}
