import { useState } from "react";
import { api } from "../api";
import type { Anime, JikanSearchResult } from "../types";
import { JikanSearch } from "./JikanSearch";

interface AddModalProps {
  onClose: () => void;
  onAdded: (anime: Anime) => void;
  libraryMalIds: Set<number>;
}

export function AddModal({ onClose, onAdded, libraryMalIds }: AddModalProps) {
  const [busyMalId, setBusyMalId] = useState<number | null>(null);

  const handlePick = async (result: JikanSearchResult) => {
    setBusyMalId(result.malId);
    try {
      const anime = await api.addFromJikan(result.malId);
      onAdded(anime);
      onClose();
    } finally {
      setBusyMalId(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal--narrow" onClick={(event) => event.stopPropagation()}>
        <button className="modal__close" onClick={onClose}>
          ×
        </button>
        <h2 className="modal__heading">Add anime</h2>
        <p className="hint">Search MyAnimeList and pick a title. Poster and score come along.</p>
        <JikanSearch onPick={handlePick} busyMalId={busyMalId} libraryMalIds={libraryMalIds} />
      </div>
    </div>
  );
}
