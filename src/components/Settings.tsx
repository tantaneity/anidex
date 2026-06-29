import { SEARCH_LANGS } from "../domain";
import { useSettings } from "../settings";
import type { SearchLang } from "../types";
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
