import { useState } from "react";
import { api } from "../api";

interface TrackFormProps {
  kind: "opening" | "ending";
  animeTitle?: string;
  lockTitle?: boolean;
  onAdded: () => void;
}

export function TrackForm({ kind, animeTitle = "", lockTitle = false, onAdded }: TrackFormProps) {
  const [title, setTitle] = useState(animeTitle);
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    await api.addTrack({
      kind,
      animeTitle: lockTitle ? animeTitle : title.trim(),
      number: number.trim() || null,
      name: name.trim(),
    });
    setNumber("");
    setName("");
    if (!lockTitle) setTitle("");
    onAdded();
  };

  return (
    <form className="ach-form" onSubmit={submit}>
      {!lockTitle && (
        <input
          placeholder="Anime title (optional)"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      )}
      <input
        placeholder={kind === "opening" ? "Number (OP1, optional)" : "Number (ED1, optional)"}
        value={number}
        onChange={(event) => setNumber(event.target.value)}
      />
      <input
        placeholder="Song name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
      />
      <button type="submit" className="manual-btn">
        Add {kind}
      </button>
    </form>
  );
}
