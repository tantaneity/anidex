import { useEffect, useRef, useState } from "react";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { api, pickSpreadsheet } from "../api";
import type { ImportSummary, LinkProgress } from "../types";

interface ImportModalProps {
  onClose: () => void;
  onImported: () => void;
}

export function ImportModal({ onClose, onImported }: ImportModalProps) {
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [linking, setLinking] = useState(false);
  const [progress, setProgress] = useState<LinkProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unlisten = useRef<UnlistenFn | null>(null);

  useEffect(() => () => unlisten.current?.(), []);

  const handleImport = async () => {
    setError(null);
    const path = await pickSpreadsheet();
    if (!path) return;
    setImporting(true);
    setSummary(null);
    try {
      const result = await api.importXlsx(path);
      setSummary(result);
      onImported();
    } catch (cause) {
      setError(String(cause));
    } finally {
      setImporting(false);
    }
  };

  const handleAutoLink = async () => {
    setError(null);
    setLinking(true);
    setProgress(null);
    unlisten.current = await api.onLinkProgress(setProgress);
    try {
      await api.autoLinkAll();
      onImported();
    } catch (cause) {
      setError(String(cause));
    } finally {
      unlisten.current?.();
      unlisten.current = null;
      setLinking(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal--narrow" onClick={(event) => event.stopPropagation()}>
        <button className="modal__close" onClick={onClose}>
          ×
        </button>
        <h2 className="modal__heading">Import from Excel</h2>
        <p className="hint">
          Reads the collection, plan-to-watch, openings, endings and achievement sheets. Re-importing
          refreshes data and keeps manual MAL links.
        </p>

        <button className="manual-btn manual-btn--primary" disabled={importing} onClick={handleImport}>
          {importing ? "Importing…" : "Pick .xlsx and import"}
        </button>

        {summary && (
          <div className="import-summary">
            <ul>
              <li>Anime: {summary.anime}</li>
              <li>Plan: {summary.watchlist}</li>
              <li>Openings: {summary.openings}</li>
              <li>Endings: {summary.endings}</li>
              <li>Achievements: {summary.achievements}</li>
            </ul>
            <button className="manual-btn manual-btn--primary" disabled={linking} onClick={handleAutoLink}>
              {linking ? "Linking to MAL…" : "Pull posters and ratings (auto-link)"}
            </button>
          </div>
        )}

        {linking && progress && (
          <div className="progress">
            <div className="progress__bar">
              <div
                className="progress__fill"
                style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
              />
            </div>
            <p className="hint">
              {progress.done} / {progress.total} · linked {progress.linked} · {progress.title}
            </p>
          </div>
        )}

        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
