"use client";

/** Validation Lab home: the reliability map (aggregate accuracy across
 * all validation studies, filterable), the study list, and a new-run
 * form (ground-truth CSV + panel). */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, type Panel, type ValidationStudy } from "@/lib/api";
import { Button, Card, EmptyState, ErrorNote, Field, inputCls, SectionTitle, Stat, StatusBadge } from "@/components/ui";

const SAMPLE_CSV = `question,kind,option,percent,segment_dimension,segment_value
"Do you drink coffee daily?",single,Yes,62,,
"Do you drink coffee daily?",single,No,38,,
"Do you drink coffee daily?",single,Yes,58,gender,female
"Do you drink coffee daily?",single,No,42,gender,female
"Do you drink coffee daily?",single,Yes,66,gender,male
"Do you drink coffee daily?",single,No,34,gender,male
"I trust store brands as much as name brands.",likert,1,9,,
"I trust store brands as much as name brands.",likert,2,14,,
"I trust store brands as much as name brands.",likert,3,31,,
"I trust store brands as much as name brands.",likert,4,29,,
"I trust store brands as much as name brands.",likert,5,17,,
`;

export default function ValidationLabPage() {
  const router = useRouter();
  const [studies, setStudies] = useState<ValidationStudy[] | null>(null);
  const [panels, setPanels] = useState<Panel[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [panelId, setPanelId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [filterCountry, setFilterCountry] = useState("");
  const [filterKind, setFilterKind] = useState("");

  useEffect(() => {
    Promise.all([api.validations(), api.panels()])
      .then(([v, p]) => {
        setStudies(v);
        const ready = p.filter((x) => x.status === "ready");
        setPanels(ready);
        if (ready.length > 0) setPanelId(ready[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  // Reliability map: per-question accuracy pooled across studies.
  const reliability = useMemo(() => {
    if (!studies) return [];
    const rows: {
      study: string;
      country: string;
      kind: string;
      question: string;
      mae: number | null;
      pearson: number | null;
    }[] = [];
    for (const s of studies) {
      if (s.status !== "complete" || !s.metrics) continue;
      if (filterCountry && s.country !== filterCountry) continue;
      for (const q of s.metrics.per_question) {
        if (filterKind && q.kind !== filterKind) continue;
        rows.push({
          study: s.name,
          country: s.country,
          kind: q.kind,
          question: q.text,
          mae: q.mae,
          pearson: q.pearson,
        });
      }
    }
    return rows;
  }, [studies, filterCountry, filterKind]);

  const aggregate = useMemo(() => {
    const maes = reliability.map((r) => r.mae).filter((v): v is number => v !== null);
    const rs = reliability.map((r) => r.pearson).filter((v): v is number => v !== null);
    return {
      n: reliability.length,
      mae: maes.length ? maes.reduce((a, b) => a + b, 0) / maes.length : null,
      pearson: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
    };
  }, [reliability]);

  async function submit() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a ground-truth CSV file first.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const job = await api.createValidation(name || file.name.replace(/\.csv$/i, ""), panelId, file);
      router.push(`/validation/${job.target_id}`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "quorum-ground-truth-sample.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const countries = [...new Set((studies ?? []).map((s) => s.country))];
  const kinds = ["single", "multi", "likert"];

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Validation lab</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">
          Upload real survey results, re-ask the identical questions on a synthetic panel,
          and measure how close the simulation gets — correlation, per-option error,
          distribution divergence, and a calibration that corrects systematic bias.
        </p>
      </div>

      {error && <ErrorNote message={error} />}

      <section className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <SectionTitle>Reliability map</SectionTitle>
          {studies === null ? (
            <div className="h-32 animate-pulse rounded-lg border border-line bg-surface" />
          ) : reliability.length === 0 ? (
            <EmptyState
              title="No validation results yet"
              body="Run a validation study to start building the reliability map — aggregate accuracy across question types and countries."
            />
          ) : (
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filter by country"
                  className="h-8 rounded-md border border-line bg-surface px-2 text-sm"
                  value={filterCountry}
                  onChange={(e) => setFilterCountry(e.target.value)}
                >
                  <option value="">All countries</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by question type"
                  className="h-8 rounded-md border border-line bg-surface px-2 text-sm"
                  value={filterKind}
                  onChange={(e) => setFilterKind(e.target.value)}
                >
                  <option value="">All question types</option>
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <div className="ml-auto flex gap-6">
                  <Stat label="Questions" value={String(aggregate.n)} />
                  <Stat label="Mean MAE" value={aggregate.mae === null ? "—" : `${aggregate.mae.toFixed(1)} pp`} />
                  <Stat label="Mean r" value={aggregate.pearson === null ? "—" : aggregate.pearson.toFixed(2)} />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-3">
                      <th className="py-2 pr-3 font-medium">Question</th>
                      <th className="py-2 pr-3 font-medium">Type</th>
                      <th className="py-2 pr-3 font-medium">Country</th>
                      <th className="py-2 pr-3 text-right font-medium">MAE (pp)</th>
                      <th className="py-2 text-right font-medium">Pearson r</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reliability.map((r, i) => (
                      <tr key={i} className="border-b border-line/60">
                        <td className="max-w-90 truncate py-2 pr-3" title={r.question}>
                          {r.question}
                        </td>
                        <td className="py-2 pr-3 text-ink-2">{r.kind}</td>
                        <td className="py-2 pr-3 text-ink-2">{r.country}</td>
                        <td className="num py-2 pr-3 text-right">{r.mae?.toFixed(1) ?? "—"}</td>
                        <td className="num py-2 text-right">{r.pearson?.toFixed(2) ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <SectionTitle>Validation studies</SectionTitle>
          {studies !== null && studies.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {studies.map((s) => (
                <Link key={s.id} href={`/validation/${s.id}`}>
                  <Card className="flex h-full flex-col gap-2 p-4 transition-colors hover:border-ink-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{s.name}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <div className="num flex items-center gap-3 text-xs text-ink-3">
                      <span>{s.country}</span>
                      <span>{s.ground_truth.questions.length} questions</span>
                      {s.metrics?.overall.mae != null && (
                        <span className="ml-auto">MAE {s.metrics.overall.mae.toFixed(1)} pp</span>
                      )}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : studies !== null ? (
            <p className="text-sm text-ink-3">None yet — run the first one from the form on the right.</p>
          ) : null}
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <SectionTitle>Compare against real data</SectionTitle>
          <Card className="space-y-4 p-5">
            {panels.length === 0 ? (
              <p className="text-sm text-ink-2">
                You need a ready panel first — <Link className="text-ultra underline" href="/panels/new">generate one</Link>.
              </p>
            ) : (
              <>
                <Field label="Name">
                  <input
                    className={inputCls}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Eurobarometer coffee questions"
                  />
                </Field>
                <Field label="Synthetic panel" hint="Should demographically match the real survey's population.">
                  <select className={inputCls} value={panelId} onChange={(e) => setPanelId(e.target.value)}>
                    {panels.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.country}, n={p.size})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Ground truth CSV"
                  hint="Columns: question, kind, option, percent — plus optional segment_dimension, segment_value."
                >
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="block w-full text-sm text-ink-2 file:mr-3 file:rounded-md file:border file:border-line file:bg-paper file:px-3 file:py-1.5 file:text-sm file:text-ink"
                  />
                </Field>
                <div className="flex items-center justify-between">
                  <button className="text-xs text-ultra hover:text-ultra-deep" onClick={downloadSample}>
                    Download sample CSV
                  </button>
                  <Button onClick={submit} disabled={submitting || !panelId}>
                    {submitting ? "Starting…" : "Run validation"}
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
