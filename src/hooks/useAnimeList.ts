import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Anime } from "../types";

export function useAnimeList() {
  const [anime, setAnime] = useState<Anime[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAnime(await api.listAnime());
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  const patchAnime = useCallback((updated: Anime) => {
    setAnime((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { anime, loading, error, refresh, patchAnime };
}
