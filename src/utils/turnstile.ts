// Cloudflare Turnstile (free bot check) for AI help questions. The script is only downloaded the
// first time a question actually needs the AI, so most visitors never load it.
// Docs: https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/

// Cloudflare's public test key ("always passes") for local development; the real site key is
// public too and lives in .env. The matching secrets are in .dev.vars / Worker secrets.
const TEST_SITE_KEY = "1x00000000000000000000AA";
const SITE_KEY: string | undefined = import.meta.env.DEV
  ? TEST_SITE_KEY
  : import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined;

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TIMEOUT_MS = 30_000;

type RenderOptions = {
  sitekey: string;
  action: string;
  appearance: "interaction-only";
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
};
type Turnstile = {
  render: (container: HTMLElement, options: RenderOptions) => string | undefined;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
    script.onerror = () => {
      script.remove();
      loading = null; // allow a retry next time (e.g. after going back online)
      reject(new Error("turnstile failed to load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Get a one-time token that proves to the Worker this is a person. The check is invisible unless
// Cloudflare is unsure, when a tick box appears inside `container`. Null if it couldn't be done
// (blocked script, offline, timed out): the caller then shows the scripted answer instead.
export async function getTurnstileToken(container: HTMLElement): Promise<string | null> {
  if (!SITE_KEY) return null;
  let turnstile: Turnstile;
  try {
    turnstile = await loadTurnstile();
  } catch {
    return null;
  }

  return new Promise((resolve) => {
    let widgetId: string | undefined;
    let settled = false;
    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Tokens work once, so throw the widget away and make a fresh one for the next question
      setTimeout(() => widgetId && turnstile.remove(widgetId), 0);
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    try {
      widgetId = turnstile.render(container, {
        sitekey: SITE_KEY,
        action: "ask", // checked by the Worker (worker/turnstile.ts)
        appearance: "interaction-only",
        callback: (token) => finish(token),
        "error-callback": () => finish(null),
        "expired-callback": () => finish(null),
        "timeout-callback": () => finish(null),
      });
    } catch {
      finish(null);
    }
  });
}
