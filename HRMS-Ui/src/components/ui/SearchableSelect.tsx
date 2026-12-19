"use client";

import { useMemo, useState } from "react";

export interface SearchableSelectOption {
  value: string;
  label: string;
  searchText?: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  value: string;
  options: SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

export default function SearchableSelect({
  value,
  options,
  onChange,
  placeholder,
  required,
  disabled,
}: SearchableSelectProps) {
  const selectedLabel =
    options.find((option) => option.value === value)?.label || "";
  const [queryState, setQueryState] = useState({
    value,
    label: selectedLabel,
    query: selectedLabel,
  });
  let query = queryState.query;
  if (queryState.value !== value || queryState.label !== selectedLabel) {
    query = selectedLabel;
    setQueryState({ value, label: selectedLabel, query: selectedLabel });
  }
  const [open, setOpen] = useState(false);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      `${option.label} ${option.searchText || ""}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [options, query]);

  return (
    <div className="relative">
      <input
        type="text"
        value={query}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const nextQuery = event.target.value;
          setQueryState({ value, label: selectedLabel, query: nextQuery });
          setOpen(true);
          const exactMatch = options.find(
            (option) =>
              option.label.toLowerCase() === nextQuery.trim().toLowerCase(),
          );
          onChange(exactMatch ? exactMatch.value : "");
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100"
      />
      {open && !disabled && (
        <div className="absolute z-[60] mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={option.disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option.value);
                  setQueryState({
                    value: option.value,
                    label: option.label,
                    query: option.label,
                  });
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {option.label}
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-xs text-slate-400">No matches found</p>
          )}
        </div>
      )}
    </div>
  );
}
