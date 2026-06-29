import { useEffect, useRef, useState } from "react";

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
}

interface DropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
}

export function Dropdown<T extends string>({ value, options, onChange }: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((option) => option.value === value);

  return (
    <div className="dropdown" ref={root}>
      <button
        className={open ? "dropdown__trigger dropdown__trigger--open" : "dropdown__trigger"}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{current?.label ?? ""}</span>
        <span className="dropdown__chevron">⌄</span>
      </button>
      {open && (
        <ul className="dropdown__menu" role="listbox">
          {options.map((option) => (
            <li key={option.value}>
              <button
                className={option.value === value ? "dropdown__item dropdown__item--active" : "dropdown__item"}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
