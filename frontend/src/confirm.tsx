import { createRoot } from "react-dom/client";
import { Dialog } from "./Dialog";

export function confirmAction(
  title: string,
  message: string,
  action: string,
  cancel = "Cancel",
  danger = false,
) {
  return new Promise<boolean>((resolve) => {
    const mount = document.createElement("div");
    document.body.append(mount);
    const root = createRoot(mount);
    let settled = false;
    function finish(value: boolean) {
      if (settled) return;
      settled = true;
      root.unmount();
      mount.remove();
      resolve(value);
    }
    root.render(
      <Dialog title={title} close={() => finish(false)}>
        <p className="decisionCopy">{message}</p>
        <div className="decisionActions">
          <button className="secondary" onClick={() => finish(false)}>
            {cancel}
          </button>
          <button
            className={danger ? "primary destructive" : "primary"}
            onClick={() => finish(true)}
          >
            {action}
          </button>
        </div>
      </Dialog>,
    );
  });
}
