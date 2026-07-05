"use client";

/** The Population View — the panel as a live grid of dots, one per
 * respondent. Doubles as the study progress indicator: dots fill with
 * color as each individual answers. Click a dot to open that persona. */

import { useMemo } from "react";
import type { Persona } from "@/lib/api";

export type DotState = {
  status: "waiting" | "answering" | "done" | "error";
  value?: string | number;
  color: string;
};

export function PopulationGrid({
  personas,
  states,
  selectedId,
  onSelect,
  running,
}: {
  personas: Persona[];
  states: Record<string, DotState>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  running: boolean;
}) {
  const size = personas.length > 400 ? 12 : personas.length > 150 ? 16 : 22;

  const dots = useMemo(
    () =>
      personas.map((p) => {
        const s = states[p.id] ?? {
          status: running ? "answering" : "waiting",
          color: "var(--line)",
        };
        return { persona: p, state: s };
      }),
    [personas, states, running],
  );

  return (
    <div
      role="listbox"
      aria-label="Panel respondents"
      className="flex flex-wrap gap-[5px]"
    >
      {dots.map(({ persona, state }) => {
        const name = persona.profile?.name ?? `Respondent ${persona.draw_index + 1}`;
        const pending = state.status === "waiting" || state.status === "answering";
        return (
          <button
            key={persona.id}
            role="option"
            aria-selected={selectedId === persona.id}
            title={`${name}${state.value !== undefined ? ` — ${state.value}` : ""}`}
            onClick={() => onSelect(persona.id)}
            className={`rounded-[4px] transition-transform hover:scale-125 ${
              pending && running ? "qm-pulse" : ""
            } ${selectedId === persona.id ? "ring-2 ring-ink ring-offset-1 ring-offset-surface" : ""}`}
            style={{
              width: size,
              height: size,
              background:
                state.status === "error" ? "transparent" : state.color,
              border:
                state.status === "error"
                  ? "2px dashed var(--ink-3)"
                  : state.status === "waiting" || state.status === "answering"
                    ? "1px solid var(--line)"
                    : "none",
            }}
          />
        );
      })}
    </div>
  );
}

export function GridLegend({
  entries,
}: {
  entries: { label: string; color: string }[];
}) {
  if (entries.length < 2) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
      {entries.map((e) => (
        <span key={e.label} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-[3px]"
            style={{ background: e.color }}
          />
          {e.label}
        </span>
      ))}
    </div>
  );
}
