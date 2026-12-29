/// <reference types="vite/client" />
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
let promptEvent: InstallEvent | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptEvent = e as InstallEvent;
  window.dispatchEvent(new Event("bb-install"));
});
// Keep drafts intact when an installed copy is replaced in another tab.
export function UpdateNotice() {
  const [available, announce] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    const sw = navigator.serviceWorker;
    const page = document.querySelector<HTMLScriptElement>(
      'script[type="module"][src]',
    );
    const ask = () => sw.controller?.postMessage("bb-version");
    const receive = (e: MessageEvent) => {
      if (e.source !== sw.controller || e.data?.type !== "bb-version" || !page)
        return;
      announce(!e.data.files.includes(new URL(page.src).pathname));
    };
    let last = Date.now();
    const check = () => {
      if (document.hidden || !navigator.onLine || Date.now() - last < 60000)
        return;
      last = Date.now();
      sw.getRegistration()
        .then((r) => r?.update())
        .catch(() => {});
      ask();
    };
    sw.addEventListener("controllerchange", ask);
    sw.addEventListener("message", receive);
    sw.register("/sw.js", { updateViaCache: "none" })
      .then(ask)
      .catch(() => {});
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      sw.removeEventListener("controllerchange", ask);
      sw.removeEventListener("message", receive);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, []);
  return available ? (
    <div className="updateApp" role="status">
      A new version is ready. Save any changes before refreshing.
      <button onClick={() => location.reload()}>Refresh app</button>
      <button aria-label="Dismiss update" onClick={() => announce(false)}>
        Later
      </button>
    </div>
  ) : null;
}
export function Install() {
  const [ready, set] = useState(!!promptEvent);
  useEffect(() => {
    const update = () => set(!!promptEvent);
    window.addEventListener("bb-install", update);
    return () => window.removeEventListener("bb-install", update);
  }, []);
  return ready ? (
    <button
      className="text installBtn"
      onClick={async () => {
        const event = promptEvent;
        if (!event) return;
        promptEvent = undefined;
        set(false);
        await event.prompt();
      }}
    >
      <Download size={15} />
      Install Budget Buddy
    </button>
  ) : null;
}
