import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { WatchStatusDef } from "./types";

const FALLBACK_COLOR = "#8a8f99";

function fallbackStatus(key: string): WatchStatusDef {
  return { key, label: key, color: FALLBACK_COLOR, sortOrder: 999, tracksEpisodes: false };
}

interface StatusesValue {
  statuses: WatchStatusDef[];
  metaOf: (key: string) => WatchStatusDef;
  reload: () => Promise<void>;
}

const StatusesContext = createContext<StatusesValue | null>(null);

export function StatusesProvider({ children }: { children: ReactNode }) {
  const [statuses, setStatuses] = useState<WatchStatusDef[]>([]);

  const reload = async () => {
    setStatuses(await api.listWatchStatuses());
  };

  useEffect(() => {
    void reload();
  }, []);

  const metaOf = (key: string) =>
    statuses.find((status) => status.key === key) ?? fallbackStatus(key);

  return (
    <StatusesContext.Provider value={{ statuses, metaOf, reload }}>
      {children}
    </StatusesContext.Provider>
  );
}

export function useStatuses(): StatusesValue {
  const value = useContext(StatusesContext);
  if (!value) throw new Error("useStatuses must be used within StatusesProvider");
  return value;
}
