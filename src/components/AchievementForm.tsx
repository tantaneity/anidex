import { useState } from "react";
import { api } from "../api";

interface AchievementFormProps {
  animeTitle?: string;
  lockTitle?: boolean;
  onAdded: () => void;
}

export function AchievementForm({ animeTitle = "", lockTitle = false, onAdded }: AchievementFormProps) {
  const [title, setTitle] = useState(animeTitle);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    await api.addAchievement({
      animeTitle: lockTitle ? animeTitle : title.trim(),
      location: location.trim() || null,
      name: name.trim(),
      description: description.trim() || null,
    });
    setName("");
    setLocation("");
    setDescription("");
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
        placeholder="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
      />
      <input
        placeholder="Location (optional)"
        value={location}
        onChange={(event) => setLocation(event.target.value)}
      />
      <textarea
        placeholder="Description (optional)"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <button type="submit" className="manual-btn">
        Add achievement
      </button>
    </form>
  );
}
