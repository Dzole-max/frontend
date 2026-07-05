"use client";

/** Audience builder: pick a country, size, and (optionally) reshape the
 * marginal distributions with tactile weight controls. A live preview
 * shows the expected demographic composition before spending tokens. */

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, type CountryInfo } from "@/lib/api";
import { Button, Card, ErrorNote, Field, inputCls, SectionTitle } from "@/components/ui";
import { seriesColor } from "@/lib/colors";

const DIM_LABELS: Record<string, string> = {
  age_bracket: "Age",
  gender: "Gender",
  income_bracket: "Household income",
  urbanicity: "Area",
};

export default function NewPanelPage() {
  const router = useRouter();
  const [countries, setCountries] = useState<CountryInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [country, setCountry] = useState("US");
  const [size, setSize] = useState(100);
  const [seed, setSeed] = useState<string>("");
  const [notes, setNotes] = useState("");
  // dimension -> category -> weight (0..1 relative)
  const [weights, setWeights] = useState<Record<string, Record<string, number>>>({});

  useEffect(() => {
    api.countries().then(setCountries).catch((e: Error) => setError(e.message));
  }, []);

  const selected = useMemo(
    () => countries?.find((c) => c.code === country) ?? null,
    [countries, country],
  );

  // Effective distribution after overrides, for the live preview.
  const preview = useMemo(() => {
    if (!selected) return null;
    const out: Record<string, Record<string, number>> = {};
    for (const [dim, dist] of Object.entries(selected.marginals)) {
      const w = weights[dim];
      if (!w || Object.values(w).every((v) => v === 1)) {
        out[dim] = dist;
        continue;
      }
      const reweighted: Record<string, number> = {};
      let total = 0;
      for (const [cat, p] of Object.entries(dist)) {
        const v = p * (w[cat] ?? 1);
        reweighted[cat] = v;
        total += v;
      }
      out[dim] = Object.fromEntries(
        Object.entries(reweighted).map(([k, v]) => [k, total > 0 ? v / total : 0]),
      );
    }
    return out;
  }, [selected, weights]);

  function setWeight(dim: string, cat: string, value: number) {
    setWeights((prev) => ({ ...prev, [dim]: { ...prev[dim], [cat]: value } }));
  }

  async function submit() {
    if (!selected || !preview) return;
    setSubmitting(true);
    setError(null);
    try {
      const overrides: Record<string, Record<string, number>> = {};
      for (const [dim, w] of Object.entries(weights)) {
        if (Object.values(w).some((v) => v !== 1)) overrides[dim] = preview[dim];
      }
      const job = await api.createPanel({
        name: name.trim() || `${country} panel, n=${size}`,
        country,
        size,
        seed: seed.trim() === "" ? undefined : Number(seed),
        overrides: Object.keys(overrides).length ? overrides : undefined,
        psychographic_notes: notes.trim() || undefined,
      });
      router.push(`/panels/${job.target_id}?job=${job.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  if (error && !countries)
    return <ErrorNote message="Could not load population data" hint={error} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Define an audience</h1>
        <p className="mt-1 text-sm text-ink-2">
          Personas are sampled from versioned census-style distributions, then enriched
          into coherent individuals. Weights below reshape the population; everything
          not touched stays representative.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Panel name">
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`${country} panel, n=${size}`}
                />
              </Field>
              <Field label="Country" hint={selected ? `distributions ${selected.version}` : undefined}>
                <select
                  className={inputCls}
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setWeights({});
                  }}
                >
                  {(countries ?? []).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={`Panel size — ${size} personas`}>
                <input
                  type="range"
                  min={20}
                  max={1000}
                  step={10}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className="w-full accent-(--ultra)"
                />
              </Field>
              <Field label="Random seed" hint="Leave blank for a fresh draw; set for reproducibility.">
                <input
                  className={inputCls}
                  value={seed}
                  onChange={(e) => setSeed(e.target.value.replace(/\D/g, ""))}
                  placeholder="random"
                  inputMode="numeric"
                />
              </Field>
            </div>
            <Field
              label="Psychographic notes (optional)"
              hint="Free-text guidance stored with the panel, e.g. “skews health-conscious; early adopters of kitchen gadgets”."
            >
              <textarea
                className={`${inputCls} h-20 py-2`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </Card>

          {selected &&
            Object.entries(selected.marginals).map(([dim, dist]) => (
              <Card key={dim} className="p-5">
                <h3 className="mb-3 text-sm font-semibold">{DIM_LABELS[dim] ?? dim}</h3>
                <div className="space-y-2.5">
                  {Object.keys(dist).map((cat) => {
                    const w = weights[dim]?.[cat] ?? 1;
                    return (
                      <div key={cat} className="grid grid-cols-[130px_1fr_52px] items-center gap-3">
                        <span className="truncate text-sm text-ink-2">{cat.replaceAll("_", " ")}</span>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.1}
                          value={w}
                          aria-label={`Weight for ${cat}`}
                          onChange={(e) => setWeight(dim, cat, Number(e.target.value))}
                          className="accent-(--ultra)"
                        />
                        <span className="num text-right text-xs text-ink-3">
                          {w === 1 ? "1×" : `${w.toFixed(1)}×`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
        </div>

        {/* Live preview */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <SectionTitle>Population preview</SectionTitle>
          <Card className="space-y-5 p-5">
            {preview ? (
              Object.entries(preview).map(([dim, dist]) => (
                <div key={dim}>
                  <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-3">
                    {DIM_LABELS[dim] ?? dim}
                  </div>
                  <div className="flex h-4 overflow-hidden rounded-[4px]">
                    {Object.entries(dist).map(([cat, p], i) => (
                      <div
                        key={cat}
                        title={`${cat}: ${(p * 100).toFixed(0)}%`}
                        style={{
                          width: `${p * 100}%`,
                          background: seriesColor(i),
                          borderRight: "2px solid var(--surface)",
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                    {Object.entries(dist).map(([cat, p], i) => (
                      <span key={cat} className="inline-flex items-center gap-1 text-[11px] text-ink-2">
                        <span className="h-2 w-2 rounded-[2px]" style={{ background: seriesColor(i) }} />
                        {cat.replaceAll("_", " ")}{" "}
                        <span className="num text-ink-3">{(p * 100).toFixed(0)}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-ink-3">Loading distributions…</p>
            )}
            {error && <ErrorNote message={error} />}
            <Button onClick={submit} disabled={submitting || !selected}>
              {submitting ? "Starting generation…" : `Generate panel (${size} personas)`}
            </Button>
            <p className="text-xs text-ink-3">
              Generation makes ~{Math.ceil(size / 20)} model calls to write persona
              profiles. You can watch progress live.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
