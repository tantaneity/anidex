import { useEffect, useRef, useState } from "react";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { api, pickSpreadsheet } from "../api";
import type { ImportSummary, LinkProgress } from "../types";

interface ImportPanelProps {
  onImported: () => void;
}

export function ImportPanel({ onImported }: ImportPanelProps) {
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [linking, setLinking] = useState(false);
  const [progress, setProgress] = useState<LinkProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unlisten = useRef<UnlistenFn | null>(null);

  useEffect(() => {
    return () => {
      unlisten.current?.();
    };
  }, []);

  const handleImport = async () => {
    setError(null);
    const path = await pickSpreadsheet();
    if (!path) {
      return;
    }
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
    <section className="view">
      <h2>Импорт из Excel</h2>
      <p className="hint">
        Берёт листы коллекции, ватчлиста, опенингов, эндингов и ачивок. Повторный импорт
        обновляет данные и сохраняет ручные привязки к MAL.
      </p>

      <button className="primary" disabled={importing} onClick={handleImport}>
        {importing ? "Импортирую…" : "Выбрать .xlsx и импортировать"}
      </button>

      {summary && (
        <div className="import-summary">
          <p>Импортировано:</p>
          <ul>
            <li>Аниме: {summary.anime}</li>
            <li>Ватчлист: {summary.watchlist}</li>
            <li>Опенинги: {summary.openings}</li>
            <li>Эндинги: {summary.endings}</li>
            <li>Ачивки: {summary.achievements}</li>
          </ul>
          <button className="primary" disabled={linking} onClick={handleAutoLink}>
            {linking ? "Привязываю к MAL…" : "Подтянуть постеры и рейтинги (авто-линк)"}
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
            {progress.done} / {progress.total} · привязано {progress.linked} · {progress.title}
          </p>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </section>
  );
}
