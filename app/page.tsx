"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Panel, type Study } from "@/lib/api";
import { Button, Card, EmptyState, ErrorNote, SectionTitle, StatusBadge } from "@/components/ui";

export default function HomePage() {
  const [panels, setPanels] = useState<Panel[] | null>(null);
  const [studies, setStudies] = useState<Study[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.panels(), api.studies()])
      .then(([p, s]) => {
        setPanels(p);
        setStudies(s);
      })
      .catch((e: Error) =>
        setError(
          `Could not reach the Quorum backend (${e.message}). Start it with: ` +
            `cd backend && .venv\\Scripts\\python -m uvicorn app.main:app --port 8000`,
        ),
      );
  }, []);

  if (error) return <ErrorNote message="Backend unavailable" hint={error} />;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Studies</h1>
        <p className="mt-1 text-sm text-ink-2">
          Test ads, concepts, and pricing against synthetic populations — then validate
          against real data.
        </p>
      </div>

      <section>
        <SectionTitle
          right={
            studies && studies.length > 0 ? (
              <Button href="/studies/new" variant="secondary">
                New study
              </Button>
            ) : undefined
          }
        >
          Recent studies
        </SectionTitle>
        {studies === null ? (
          <ListSkeleton />
        ) : studies.length === 0 ? (
          <EmptyState
            title="No studies yet"
            body="A study runs a stimulus — a survey, ad copy, a concept, or a price test — against every persona in a panel."
            action={
              <Button href={panels && panels.length > 0 ? "/studies/new" : "/panels/new"}>
                {panels && panels.length > 0 ? "Create your first study" : "Start by generating a panel"}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {studies.map((s) => (
              <Link key={s.id} href={`/studies/${s.id}`}>
                <Card className="flex h-full flex-col gap-2 p-4 transition-colors hover:border-ink-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{s.name}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-ink-3">
                    <span className="uppercase tracking-wide">{s.kind.replaceAll("_", " ")}</span>
                    {s.is_mock && <span className="text-warn">· simulated</span>}
                    <span className="ml-auto num">{new Date(s.created_at).toLocaleDateString()}</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle
          right={
            panels && panels.length > 0 ? (
              <Button href="/panels/new" variant="secondary">
                New audience
              </Button>
            ) : undefined
          }
        >
          Panels
        </SectionTitle>
        {panels === null ? (
          <ListSkeleton />
        ) : panels.length === 0 ? (
          <EmptyState
            title="No panels yet"
            body="A panel is a reusable synthetic population — hundreds of individual personas sampled from real demographic distributions."
            action={<Button href="/panels/new">Generate a panel</Button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {panels.map((p) => (
              <Link key={p.id} href={`/panels/${p.id}`}>
                <Card className="flex h-full flex-col gap-2 p-4 transition-colors hover:border-ink-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{p.name}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-ink-3">
                    <span>{p.country}</span>
                    <span className="num">{p.size} personas</span>
                    <span className="num ml-auto">seed {p.seed}</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[0, 1].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-lg border border-line bg-surface" />
      ))}
    </div>
  );
}
