"use client";

/** Validation report: overall accuracy, the real-vs-synthetic scatter
 * with identity line, per-question detail, per-segment error, and the
 * calibration before/after comparison. */

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, type ValidationQuestionMetrics, type ValidationStudy } from "@/lib/api";
import { IdentityScatter } from "@/components/charts";
import { Card, ErrorNote, SectionTitle, Stat, StatusBadge } from "@/components/ui";
import { seriesColor } from "@/lib/colors";

export default function ValidationReportPage() {
  const { id } = useParams<{ id: string }>();
  const [study, setStudy] = useState<ValidationStudy | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api.validation(id).then(setStudy), [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  // Poll while running.
  useEffect(() => {
    if (!study || study.status !== "running") return;
    const t = setInterval(() => {
      load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(t);
  }, [study, load]);

  if (error) return <ErrorNote message="Could not load validation study" hint={error} />;
  if (!study) return <div className="h-40 animate-pulse rounded-lg border border-line bg-surface" />;

  const m = study.metrics;

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{study.name}</h1>
          <StatusBadge status={study.status} />
        </div>
        <p className="mt-1 text-sm text-ink-2">
          Real survey vs synthetic panel · {study.country} ·{" "}
          {study.ground_truth.questions.length} questions
        </p>
      </div>

      {study.status === "running" && (
        <Card className="p-6 text-sm text-ink-2">
          The synthetic panel is answering the ground-truth questions. This page updates
          automatically.
        </Card>
      )}
      {study.status === "failed" && (
        <ErrorNote
          message="This validation run failed."
          hint="Check that the backend has an API key (or MOCK_LLM=1) and try again."
        />
      )}

      {m && (
        <>
          <Card className="flex flex-wrap gap-x-12 gap-y-4 p-6">
            <Stat
              label="Mean abs. error"
              value={m.overall.mae === null ? "—" : `${m.overall.mae.toFixed(1)} pp`}
              sub="per answer option"
            />
            <Stat
              label="Pearson r"
              value={m.overall.pearson === null ? "—" : m.overall.pearson.toFixed(3)}
              sub="across options"
            />
            <Stat
              label="Spearman ρ"
              value={m.overall.spearman === null ? "—" : m.overall.spearman.toFixed(3)}
              sub="rank agreement"
            />
            <Stat
              label="JS divergence"
              value={m.overall.jsd === null ? "—" : m.overall.jsd.toFixed(3)}
              sub="0 = identical distributions"
            />
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <SectionTitle>Real vs synthetic</SectionTitle>
              <p className="-mt-3 mb-3 text-sm text-ink-2">
                Each dot is one answer option. On the dashed line = perfect agreement.
              </p>
              <IdentityScatter
                points={m.scatter.map((p) => ({
                  real: p.real,
                  synthetic: p.synthetic,
                  label: p.question,
                }))}
              />
            </Card>

            <Card className="p-6">
              <SectionTitle>Calibration</SectionTitle>
              {m.calibration ? (
                <div className="space-y-4">
                  <p className="-mt-3 text-sm text-ink-2">
                    A correction fitted on {m.calibration.n_train_points} training options
                    (synthetic → real), evaluated on {m.calibration.n_test_points} held-out
                    options from unseen questions.
                  </p>
                  <div className="space-y-2">
                    <CalibrationBar
                      label="Uncalibrated"
                      value={m.calibration.test_mae_before}
                      max={maxMae(m)}
                      color="var(--ink-3)"
                    />
                    <CalibrationBar
                      label="Linear"
                      value={m.calibration.test_mae_linear}
                      max={maxMae(m)}
                      color={seriesColor(0)}
                    />
                    <CalibrationBar
                      label="Isotonic"
                      value={m.calibration.test_mae_isotonic}
                      max={maxMae(m)}
                      color={seriesColor(1)}
                    />
                  </div>
                  <p className="num text-xs text-ink-3">
                    linear fit: real ≈ {m.calibration.linear.slope.toFixed(2)} × synthetic
                    {m.calibration.linear.intercept >= 0 ? " + " : " − "}
                    {Math.abs(m.calibration.linear.intercept).toFixed(1)}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-ink-2">
                  Not enough questions to fit a calibration — upload a ground truth with at
                  least ~4 questions so train and held-out splits both have data.
                </p>
              )}
            </Card>
          </div>

          <SectionTitle>Per question</SectionTitle>
          <div className="space-y-6">
            {m.per_question.map((q, i) => (
              <QuestionReport key={i} index={i} q={q} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function maxMae(m: NonNullable<ValidationStudy["metrics"]>): number {
  const c = m.calibration;
  if (!c) return 10;
  return Math.max(c.test_mae_before ?? 0, c.test_mae_linear ?? 0, c.test_mae_isotonic ?? 0, 1);
}

function CalibrationBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number | null;
  max: number;
  color: string;
}) {
  if (value === null) return null;
  return (
    <div className="grid grid-cols-[92px_1fr_72px] items-center gap-3 text-sm">
      <span className="text-ink-2">{label}</span>
      <div className="h-3.5 overflow-hidden rounded-[4px] bg-paper">
        <div
          className="h-full rounded-[4px]"
          style={{ width: `${(value / max) * 100}%`, background: color }}
        />
      </div>
      <span className="num text-right text-ink">{value.toFixed(2)} pp</span>
    </div>
  );
}

function QuestionReport({ index, q }: { index: number; q: ValidationQuestionMetrics }) {
  return (
    <Card className="p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-ink-3">
            Q{index + 1} · {q.kind}
          </span>
          <h3 className="mt-0.5 text-base font-semibold">{q.text}</h3>
        </div>
        <div className="num flex gap-5 text-xs text-ink-2">
          <span>MAE {q.mae?.toFixed(1) ?? "—"} pp</span>
          <span>r {q.pearson?.toFixed(2) ?? "—"}</span>
          <span>JSD {q.jsd?.toFixed(3) ?? "—"}</span>
        </div>
      </div>

      {/* Paired real/synthetic bars per option */}
      <div className="space-y-2.5">
        {q.per_option.map((o) => {
          const scale = Math.max(...q.per_option.map((x) => Math.max(x.real, x.synthetic)), 1);
          return (
            <div key={o.option} className="grid grid-cols-[minmax(90px,220px)_1fr_120px] items-center gap-3 text-sm">
              <span className="truncate text-ink-2" title={o.option}>
                {o.option}
              </span>
              <div className="space-y-1">
                <PairBar value={o.real} scale={scale} color="var(--ink-3)" />
                <PairBar value={o.synthetic} scale={scale} color={seriesColor(0)} />
              </div>
              <span className="num text-right text-xs">
                <span className="text-ink-3">{o.real.toFixed(1)}%</span>{" "}
                <span className="text-ink">→ {o.synthetic.toFixed(1)}%</span>{" "}
                <span className={o.error > 0 ? "text-warn" : "text-ink-3"}>
                  ({o.error > 0 ? "+" : ""}
                  {o.error.toFixed(1)})
                </span>
              </span>
            </div>
          );
        })}
        <div className="flex gap-4 pt-1 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-[3px]" style={{ background: "var(--ink-3)" }} /> real
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-[3px]" style={{ background: seriesColor(0) }} /> synthetic
          </span>
        </div>
      </div>

      {Object.keys(q.segments).length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <h4 className="mb-2 text-sm font-medium text-ink-2">Per-segment error</h4>
          <div className="flex flex-wrap gap-6">
            {Object.entries(q.segments).map(([dim, segs]) => (
              <table key={dim} className="text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-ink-3">
                    <th className="pb-1 pr-4 font-medium">{dim.replaceAll("_", " ")}</th>
                    <th className="pb-1 text-right font-medium">MAE (pp)</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(segs).map(([seg, row]) => (
                    <tr key={seg} className="border-t border-line/60">
                      <td className="py-1 pr-4 text-ink-2">{seg.replaceAll("_", " ")}</td>
                      <td className="num py-1 text-right">{row.mae?.toFixed(1) ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function PairBar({ value, scale, color }: { value: number; scale: number; color: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-[3px] bg-paper">
      <div
        className="h-full rounded-[3px]"
        style={{ width: `${(value / scale) * 100}%`, background: color }}
      />
    </div>
  );
}
