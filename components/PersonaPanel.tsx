"use client";

/** Side panel for one persona: demographics, profile, and (optionally)
 * their verbatim answers in the current study. */

import type { Persona } from "@/lib/api";

export function PersonaPanel({
  persona,
  verbatims,
  onClose,
}: {
  persona: Persona;
  verbatims?: { question: string; answer: Record<string, unknown> }[];
  onClose: () => void;
}) {
  const d = persona.demographics;
  const p = persona.profile;
  return (
    <aside
      aria-label="Persona detail"
      className="flex h-full flex-col gap-4 overflow-y-auto rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold leading-tight">
            {p?.name ?? `Respondent ${persona.draw_index + 1}`}
          </h3>
          <p className="text-sm text-ink-2">
            {p?.occupation ?? d.employment} · {String(d.age)} · {String(d.gender)}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close persona detail"
          className="rounded p-1 text-ink-3 hover:bg-paper hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <Item label="Income" value={String(d.income_bracket)} />
        <Item label="Education" value={String(d.education)} />
        <Item label="Area" value={String(d.urbanicity)} />
        <Item label="Household" value={p?.household ?? "—"} />
        <Item label="Spending" value={p?.spending_style ?? "—"} />
        <Item label="Media" value={(p?.media_diet ?? []).join(", ") || "—"} />
      </dl>

      {p?.values && p.values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {p.values.map((v) => (
            <span key={v} className="rounded-full bg-ultra-wash px-2.5 py-0.5 text-xs text-ultra-deep">
              {v}
            </span>
          ))}
        </div>
      )}

      {p?.counter_stereotypical_traits && p.counter_stereotypical_traits.length > 0 && (
        <div className="rounded-md border border-line bg-paper px-3 py-2 text-sm">
          <span className="text-xs font-medium uppercase tracking-wide text-ink-3">
            Against type
          </span>
          <p className="mt-0.5 text-ink-2">{p.counter_stereotypical_traits.join(" · ")}</p>
        </div>
      )}

      {p?.life_context && <p className="text-sm leading-relaxed text-ink-2">{p.life_context}</p>}

      {verbatims && verbatims.length > 0 && (
        <div className="border-t border-line pt-3">
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-3">
            Answers in this study
          </h4>
          <ul className="space-y-3">
            {verbatims.map((v, i) => (
              <li key={i} className="text-sm">
                <p className="text-ink-3">{v.question}</p>
                <p className="mt-0.5 font-medium text-ink">{formatAnswer(v.answer)}</p>
                {typeof v.answer.reason === "string" && (
                  <p className="mt-0.5 italic text-ink-2">“{v.answer.reason}”</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="text-ink">{value.replaceAll("_", " ")}</dd>
    </div>
  );
}

function formatAnswer(a: Record<string, unknown>): string {
  if ("error" in a) return "(no usable answer)";
  if (typeof a.choice === "string") return a.choice;
  if (typeof a.rating === "number") return `${a.rating} / scale`;
  if (Array.isArray(a.choices)) return a.choices.join(", ") || "(none)";
  if (typeof a.text === "string") return a.text;
  if (typeof a.too_expensive === "number")
    return `too cheap ${a.too_cheap} · bargain ${a.bargain} · expensive ${a.expensive} · too expensive ${a.too_expensive}`;
  return JSON.stringify(a);
}
