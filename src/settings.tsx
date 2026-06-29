import { createContext, useContext, useState, type ReactNode } from "react";
import type { SearchLang } from "./types";

const STORAGE_KEY = "anidex.searchLang";

interface SettingsValue {
  searchLang: SearchLang;
  setSearchLang: (lang: SearchLang) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [searchLang, setLang] = useState<SearchLang>(
    () => (localStorage.getItem(STORAGE_KEY) as SearchLang | null) ?? "auto",
  );

  const setSearchLang = (lang: SearchLang) => {
    localStorage.setItem(STORAGE_KEY, lang);
    setLang(lang);
  };

  return (
    <SettingsContext.Provider value={{ searchLang, setSearchLang }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used within SettingsProvider");
  return value;
}
