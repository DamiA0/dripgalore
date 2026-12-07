// Registers the service worker (live builds only) and tells the app when an update has arrived
export const UPDATE_EVENT = "dg-sw-updated";

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });

    // A new version took over: let the app offer a refresh (not on the very first install)
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) window.dispatchEvent(new Event(UPDATE_EVENT));
    });
  });
}