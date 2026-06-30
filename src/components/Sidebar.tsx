import { PIPELINE_STAGES } from "../domain";
import type { PipelineKey } from "../domain";
import { useStatuses } from "../statuses";
import type { WatchStatus } from "../types";

export type NavView = "library" | "tier" | "openings" | "achievements" | "stats" | "settings";

export type Filter =
  | { kind: "all" }
  | { kind: "watch"; value: WatchStatus }
  | { kind: "pipeline"; value: PipelineKey };

export interface SidebarCounts {
  total: number;
  watch: Record<WatchStatus, number>;
  pipeline: Record<PipelineKey, number>;
}

interface SidebarProps {
  view: NavView;
  filter: Filter;
  counts: SidebarCounts;
  onView: (view: NavView) => void;
  onFilter: (filter: Filter) => void;
}

const NAV: { view: NavView; label: string; glyph: string }[] = [
  { view: "library", label: "Library", glyph: "▢" },
  { view: "tier", label: "Tier list", glyph: "▤" },
  { view: "openings", label: "Openings", glyph: "◍" },
  { view: "achievements", label: "Achievements", glyph: "✦" },
  { view: "stats", label: "Stats", glyph: "▦" },
  { view: "settings", label: "Settings", glyph: "⚙" },
];

export function Sidebar({ view, filter, counts, onView, onFilter }: SidebarProps) {
  const { statuses } = useStatuses();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand__mark">録</span>
        <span className="brand__name">anidex</span>
      </div>

      <nav className="sidebar__nav">
        {NAV.map((item) => (
          <button
            key={item.view}
            className={view === item.view ? "navitem navitem--active" : "navitem"}
            onClick={() => onView(item.view)}
          >
            <span className="navitem__glyph">{item.glyph}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar__group">
        <span className="sidebar__heading">Status</span>
        <FilterRow
          active={view === "library" && filter.kind === "all"}
          dot={null}
          label="All"
          count={counts.total}
          onClick={() => onFilter({ kind: "all" })}
        />
        {statuses.map((meta) => (
          <FilterRow
            key={meta.key}
            active={view === "library" && filter.kind === "watch" && filter.value === meta.key}
            dot={meta.color}
            label={meta.label}
            count={counts.watch[meta.key] ?? 0}
            onClick={() => onFilter({ kind: "watch", value: meta.key })}
          />
        ))}
      </div>

      <div className="sidebar__group">
        <span className="sidebar__heading">Pipeline</span>
        {PIPELINE_STAGES.map((meta) => (
          <FilterRow
            key={meta.key}
            active={view === "library" && filter.kind === "pipeline" && filter.value === meta.key}
            dot={meta.color}
            label={meta.label}
            count={counts.pipeline[meta.key]}
            onClick={() => onFilter({ kind: "pipeline", value: meta.key })}
          />
        ))}
      </div>
    </aside>
  );
}

interface FilterRowProps {
  active: boolean;
  dot: string | null;
  label: string;
  count: number;
  onClick: () => void;
}

function FilterRow({ active, dot, label, count, onClick }: FilterRowProps) {
  return (
    <button className={active ? "filterrow filterrow--active" : "filterrow"} onClick={onClick}>
      <span className="filterrow__dot" style={{ background: dot ?? "transparent" }} />
      <span className="filterrow__label">{label}</span>
      <span className="filterrow__count">{count}</span>
    </button>
  );
}
