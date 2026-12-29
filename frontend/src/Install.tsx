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
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Online app remains usable. */
    });
  });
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
