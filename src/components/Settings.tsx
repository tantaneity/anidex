import { useEffect, useState } from "react";
import { api } from "../api";
import { SEARCH_LANGS } from "../domain";
import { useSettings } from "../settings";
import { useStatuses } from "../statuses";
import type { SearchLang, WatchStatusDef } from "../types";
import { Dropdown } from "./Dropdown";

interface SettingsProps {
  onImport: () => void;
  onRelink: () => void;
}

export function Settings({ onImport, onRelink }: SettingsProps) {
  const { searchLang, setSearchLang } = useSettings();

  return (
    <div className="page">
      <h1 className="page__title">Settings</h1>

      <h3 className="stats__sub">Search</h3>
      <div className="setting-row">
        <div className="setting-row__text">
          <strong>Search language</strong>
          <span className="hint">
            Language you type titles in. Non-English is translated before hitting MyAnimeList.
            Auto-detect handles Russian on its own.
          </span>
        </div>
        <Dropdown
          value={searchLang}
          options={SEARCH_LANGS.map((lang) => ({ value: lang.value, label: lang.label }))}
          onChange={(value) => setSearchLang(value as SearchLang)}
        />
      </div>

      <h3 className="stats__sub">Statuses</h3>
      <p className="hint">
        Rename, recolor or reorder watch statuses. One marked “tracks episodes” shows the watched
        counter and progress bar.
      </p>
      <StatusManager />

      <h3 className="stats__sub">Data</h3>
      <div className="setting-row">
        <div className="setting-row__text">
          <strong>Import from Excel</strong>
          <span className="hint">Load the collection, plan list, openings, endings and achievements.</span>
        </div>
        <button className="manual-btn" onClick={onImport}>
          Import
        </button>
      </div>
      <div className="setting-row">
        <div className="setting-row__text">
          <strong>Re-link all posters</strong>
          <span className="hint">
            Clears every MAL link and matches again (titles translated first). Use after wrong matches.
          </span>
        </div>
        <button className="manual-btn" onClick={onRelink}>
          Re-link
        </button>
      </div>
    </div>
  );
}

function StatusManager() {
  const { statuses, reload } = useStatuses();
  const [rows, setRows] = useState<WatchStatusDef[]>(statuses);

  useEffect(() => setRows(statuses), [statuses]);

  const patchLocal = (key: string, patch: Partial<WatchStatusDef>) =>
    setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const persist = async (status: WatchStatusDef) => {
    await api.saveWatchStatus(status);
    await reload();
  };

  const commit = (key: string) => {
    const row = rows.find((item) => item.key === key);
    if (row) void persist(row);
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const a = rows[index];
    const b = rows[target];
    await api.saveWatchStatus({ ...a, sortOrder: b.sortOrder });
    await api.saveWatchStatus({ ...b, sortOrder: a.sortOrder });
    await reload();
  };

  const add = async () => {
    const sortOrder = rows.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;
    await persist({
      key: crypto.randomUUID(),
      label: "New status",
      color: "#8a8f99",
      sortOrder,
      tracksEpisodes: false,
    });
  };

  const remove = async (key: string) => {
    await api.deleteWatchStatus(key);
    await reload();
  };

  return (
    <div className="status-manager">
      {rows.map((row, index) => (
        <div className="status-row" key={row.key}>
          <div className="status-row__order">
            <button onClick={() => void move(index, -1)} disabled={index === 0} title="Move up">
              ▲
            </button>
            <button
              onClick={() => void move(index, 1)}
              disabled={index === rows.length - 1}
              title="Move down"
            >
              ▼
            </button>
          </div>
          <input
            type="color"
            className="status-row__color"
            value={row.color}
            onChange={(event) => {
              patchLocal(row.key, { color: event.target.value });
              void persist({ ...row, color: event.target.value });
            }}
          />
          <input
            className="status-row__label"
            value={row.label}
            onChange={(event) => patchLocal(row.key, { label: event.target.value })}
            onBlur={() => commit(row.key)}
          />
          <label className="status-row__tracks">
            <input
              type="checkbox"
              checked={row.tracksEpisodes}
              onChange={(event) => {
                patchLocal(row.key, { tracksEpisodes: event.target.checked });
                void persist({ ...row, tracksEpisodes: event.target.checked });
              }}
            />
            Tracks episodes
          </label>
          <button
            className="status-row__delete"
            onClick={() => void remove(row.key)}
            disabled={rows.length <= 1}
            title="Delete"
          >
            ×
          </button>
        </div>
      ))}
      <button className="manual-btn" onClick={() => void add()}>
        Add status
      </button>
    </div>
  );
}
