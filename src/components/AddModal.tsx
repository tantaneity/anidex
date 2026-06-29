import { useState } from "react";
import { api } from "../api";
import type { JikanSearchResult } from "../types";
import { JikanSearch } from "./JikanSearch";

interface AddModalProps {
  onClose: () => void;
  onAdded: () => void;
}

export function AddModal({ onClose, onAdded }: AddModalProps) {
  const [busyMalId, setBusyMalId] = useState<number | null>(null);

  const handlePick = async (result: JikanSearchResult) => {
    setBusyMalId(result.malId);
    try {
      await api.addFromJikan(result.malId);
      onAdded();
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
        <JikanSearch onPick={handlePick} busyMalId={busyMalId} />
      </div>
    </div>
  );
}
