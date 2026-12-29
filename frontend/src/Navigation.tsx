import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "./art";

export function useNavigation() {
  const [collapsed, collapse] = useState(() => {
    try {
      return localStorage.getItem("bb.sidebar") === "hidden";
    } catch {
      return false;
    }
  });
  const [menu, toggle] = useState(false);
  function desktop(hidden: boolean) {
    collapse(hidden);
    try {
      localStorage.setItem("bb.sidebar", hidden ? "hidden" : "open");
    } catch {
      /* Private browsing */
    }
    requestAnimationFrame(() =>
      document.getElementById(hidden ? "showRail" : "hideRail")?.focus(),
    );
  }
  function close() {
    toggle(false);
    document.getElementById("openNav")?.focus();
  }
  useEffect(() => {
    if (!menu) return;
    const aside = document.getElementById("sideNav")!;
    const main = document.querySelector("main")!;
    main.inert = true;
    const items = () =>
      Array.from(
        aside.querySelectorAll<HTMLElement>("button:not(:disabled),select"),
      ).filter((el) => el.getClientRects().length);
    items()[0]?.focus();
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const list = items(),
          first = list[0],
          last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    const media = window.matchMedia("(max-width:1040px)");
    const resize = () => {
      if (!media.matches) toggle(false);
    };
    media.addEventListener("change", resize);
    document.addEventListener("keydown", keys);
    return () => {
      main.inert = false;
      media.removeEventListener("change", resize);
      document.removeEventListener("keydown", keys);
    };
  }, [menu]);
  const railClass = [menu ? "show" : "", collapsed ? "collapsedRail" : ""].join(
    " ",
  );
  const restorer = collapsed && (
    <button
      id="showRail"
      className="railToggle railRestore"
      aria-label="Show sidebar"
      aria-controls="sideNav"
      aria-expanded={false}
      title="Show sidebar"
      onClick={() => desktop(false)}
    >
      <Menu size={20} />
    </button>
  );
  const heading = (
    <div className="railHeading">
      <div className="brand">
        <Logo />
        BudgetBuddy
      </div>
      <button
        id="hideRail"
        className="railToggle railDesktop"
        aria-label="Hide sidebar"
        aria-controls="sideNav"
        aria-expanded={true}
        title="Hide sidebar"
        onClick={() => desktop(true)}
      >
        <Menu size={18} />
      </button>
      {menu && (
        <button
          className="railToggle railClose"
          aria-label="Close navigation"
          onClick={close}
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
  return { menu, toggle, railClass, restorer, heading, close };
}
