"use client";

/** Panel detail: generation progress, then a browsable population of
 * personas (the grid view of who lives in this panel). */

import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, pollJob, type Panel, type Persona } from "@/lib/api";
import { PersonaPanel } from "@/components/PersonaPanel";
import { PopulationGrid, type DotState } from "@/components/PopulationGrid";
import { Button, Card, ErrorNote, SectionTitle, Stat, StatusBadge } from "@/components/ui";

export default function PanelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("job");

  const [panel, setPanel] = useState<Panel | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const p = await api.panel(id);
    setPanel(p);
    if (p.status === "ready") setPersonas(await api.personas(id));
    return p;
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    pollJob(jobId, (job) => {
      if (cancelled) return;
      setProgress({ done: job.progress, total: job.total });
      if (job.status === "failed") setError(job.error ?? "Panel generation failed.");
    })
      .then(() => {
        if (!cancelled) void load();
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId, load]);

  const states = useMemo(() => {
    const map: Record<string, DotState> = {};
    for (const p of personas) {
      map[p.id] = { status: "done", color: "var(--ultra)" };
    }
    return map;
  }, [personas]);

  const selected = personas.find((p) => p.id === selectedId) ?? null;

  if (error) return <ErrorNote message="Something went wrong" hint={error} />;
  if (!panel) return <div className="h-40 animate-pulse rounded-lg border border-line bg-surface" />;

  const generating = panel.status === "generating" || (jobId !== null && panel.status !== "ready");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{panel.name}</h1>
            <StatusBadge status={generating ? "generating" : panel.status} />
          </div>
          <p className="mt-1 text-sm text-ink-2">
            {panel.country} · sampled from {panel.distribution_version}
          </p>
        </div>
        {panel.status === "ready" && (
          <Button href={`/studies/new?panel=${panel.id}`}>Run a study on this panel</Button>
        )}
      </div>

      <Card className="flex flex-wrap gap-x-10 gap-y-3 p-5">
        <Stat label="Personas" value={String(panel.size)} />
        <Stat label="Seed" value={String(panel.seed)} sub="reproducible draw" />
        <Stat label="Distributions" value={panel.distribution_version} />
        {generating && progress && (
          <Stat
            label="Enrichment"
            value={`${progress.done} / ${progress.total || panel.size}`}
            sub="personas written"
          />
        )}
      </Card>

      {generating ? (
        <Card className="p-6">
          <SectionTitle>Writing personas…</SectionTitle>
          <p className="mb-4 max-w-lg text-sm text-ink-2">
            Each demographic skeleton is being enriched into a full individual — occupation,
            household, values, media diet, and one or two traits that break the stereotype.
          </p>
          <ProgressDots total={panel.size} done={progress?.done ?? 0} />
        </Card>
      ) : personas.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-6">
            <SectionTitle>The population</SectionTitle>
            <p className="mb-4 text-sm text-ink-2">
              One dot per persona. Click anyone to meet them.
            </p>
            <PopulationGrid
              personas={personas}
              states={states}
              selectedId={selectedId}
              onSelect={(pid) => setSelectedId(pid === selectedId ? null : pid)}
              running={false}
            />
          </Card>
          <div className="lg:sticky lg:top-6 lg:h-[calc(100vh-6rem)] lg:self-start">
            {selected ? (
              <PersonaPanel persona={selected} onClose={() => setSelectedId(null)} />
            ) : (
              <Card className="flex h-full min-h-48 items-center justify-center p-6 text-center text-sm text-ink-3">
                Select a dot to see that persona&apos;s full profile.
              </Card>
            )}
          </div>
        </div>
      ) : (
        <ErrorNote
          message="This panel has no personas."
          hint="Generation may have failed — try creating the panel again."
        />
      )}
    </div>
  );
}

function ProgressDots({ total, done }: { total: number; done: number }) {
  const size = total > 400 ? 12 : total > 150 ? 16 : 22;
  return (
    <div className="flex flex-wrap gap-[5px]">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`rounded-[4px] ${i >= done ? "qm-pulse" : ""}`}
          style={{
            width: size,
            height: size,
            background: i < done ? "var(--ultra)" : "var(--line)",
          }}
        />
      ))}
    </div>
  );
}
