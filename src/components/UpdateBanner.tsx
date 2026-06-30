import { useEffect, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export function UpdateBanner() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    check()
      .then((found) => {
        if (found) setUpdate(found);
      })
      .catch(() => {});
  }, []);

  if (!update || dismissed) return null;

  const install = async () => {
    setBusy(true);
    setError(null);
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch (cause) {
      setError(String(cause));
      setBusy(false);
    }
  };

  return (
    <div className="update-banner">
      <div className="update-banner__text">
        <strong>Update {update.version} available</strong>
        {error && <span className="error">{error}</span>}
      </div>
      <div className="update-banner__actions">
        <button className="manual-btn manual-btn--primary" disabled={busy} onClick={install}>
          {busy ? "Installing…" : "Install & restart"}
        </button>
        <button className="manual-btn" disabled={busy} onClick={() => setDismissed(true)}>
          Later
        </button>
      </div>
    </div>
  );
}
