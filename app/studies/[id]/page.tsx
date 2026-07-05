"use client";

/** Study page — three states:
 *  draft:    cost estimate + "Run study"
 *  running:  the live Population View (dots fill as respondents answer)
 *  complete: results dashboard + the same grid as a browsable record
 */

import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  pollJob,
  type CostEstimate,
  type Job,
  type Persona,
  type Question,
  type QuestionResult,
  type Study,
  type StudyResults,
} from "@/lib/api";
import { answerColor } from "@/lib/colors";
import {
  CrosstabStacks,
  LikertBars,
  OptionBars,
  VanWestendorpChart,
  WinRate,
} from "@/components/charts";
import { PersonaPanel } from "@/components/PersonaPanel";
import { GridLegend, PopulationGrid, type DotState } from "@/components/PopulationGrid";
import { Button, Card, ErrorNote, SectionTitle, Stat, StatusBadge } from "@/components/ui";
import { likertColor, seriesColor } from "@/lib/colors";

const CROSSTAB_DIMS = [
  ["age_bracket", "Age"],
  ["gender", "Gender"],
  ["income_bracket", "Income"],
  ["education", "Education"],
  ["urbanicity", "Area"],
] as const;

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();

  const [study, setStudy] = useState<Study | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [estimate, setEstimate] = useState<CostEstimate | null>(null);
  const [results, setResults] = useState<StudyResults | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [colorQuestionId, setColorQuestionId] = useState<string | null>(null);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(null);
  const [crosstabBy, setCrosstabBy] = useState<string>("");
  const liveAnswers = useRef<Record<string, Record<string, { status: string; value?: string | number }>>>({});

  const load = useCallback(async () => {
    const s = await api.study(id);
    setStudy(s);
    const qs = await api.studyQuestions(id);
    setQuestions(qs);
    setColorQuestionId((prev) => prev ?? qs[0]?.id ?? null);
    setPersonas(await api.personas(s.panel_id));
    if (s.status === "draft" || s.status === "failed") setEstimate(await api.estimate(id));
    if (s.status === "complete") setResults(await api.results(id));
    if (s.status === "running") setRunning(true);
    return s;
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  // Fetch crosstabs on demand.
  useEffect(() => {
    if (!study || study.status !== "complete") return;
    api
      .results(id, crosstabBy || undefined)
      .then(setResults)
      .catch((e: Error) => setError(e.message));
  }, [crosstabBy, study, id]);

  async function run() {
    setError(null);
    try {
      const j = await api.runStudy(id);
      setRunning(true);
      setStudy((s) => (s ? { ...s, status: "running" } : s));
      await pollJob(j.id, (tick) => {
        setJob(tick);
        if (tick.detail?.answers) {
          // Merge — the API returns the full map while running.
          liveAnswers.current = tick.detail.answers;
        }
        if (tick.status === "failed") setError(tick.error ?? "Run failed.");
      });
      setRunning(false);
      await load();
    } catch (e) {
      setRunning(false);
      setError((e as Error).message);
    }
  }

  const colorQuestion = useMemo(
    () => questions.find((q) => q.id === colorQuestionId) ?? null,
    [questions, colorQuestionId],
  );

  // Dot states for the Population View, for the selected question.
  const dotStates = useMemo<Record<string, DotState>>(() => {
    const map: Record<string, DotState> = {};
    if (!colorQuestion) return map;

    if (results) {
      const qr = results.questions.find((q) => q.id === colorQuestion.id);
      for (const v of qr?.verbatims ?? []) {
        const value = extractValue(v.answer);
        map[v.persona_id] = {
          status: "error" in v.answer ? "error" : "done",
          value,
          color:
            "error" in v.answer
              ? "var(--line)"
              : answerColor(value, colorQuestion),
        };
      }
      return map;
    }

    for (const [personaId, byQuestion] of Object.entries(liveAnswers.current)) {
      const summary = byQuestion[colorQuestion.id];
      if (!summary) {
        map[personaId] = { status: "answering", color: "var(--line)" };
        continue;
      }
      map[personaId] = {
        status: summary.status === "error" ? "error" : "done",
        value: summary.value,
        color:
          summary.status === "error"
            ? "var(--line)"
            : answerColor(summary.value, colorQuestion),
      };
    }
    return map;
    // job dependency drives re-computation while polling
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorQuestion, results, job]);

  const legend = useMemo(() => {
    if (!colorQuestion) return [];
    if (colorQuestion.kind === "likert") {
      const n = colorQuestion.scale_max ?? 5;
      return Array.from({ length: n }, (_, i) => ({
        label: `${i + 1}`,
        color: likertColor(i + 1, n),
      }));
    }
    if (colorQuestion.options) {
      return colorQuestion.options.map((opt, i) => ({ label: opt, color: seriesColor(i) }));
    }
    return [{ label: "answered", color: "#8b8fa3" }];
  }, [colorQuestion]);

  const selectedPersona = personas.find((p) => p.id === selectedPersonaId) ?? null;
  const selectedVerbatims = useMemo(() => {
    if (!selectedPersona || !results) return undefined;
    return results.questions
      .map((qr) => {
        const v = qr.verbatims.find((x) => x.persona_id === selectedPersona.id);
        return v ? { question: qr.text, answer: v.answer } : null;
      })
      .filter((x): x is { question: string; answer: Record<string, unknown> } => x !== null);
  }, [selectedPersona, results]);

  if (error && !study) return <ErrorNote message="Could not load study" hint={error} />;
  if (!study) return <div className="h-40 animate-pulse rounded-lg border border-line bg-surface" />;

  const status = running ? "running" : study.status;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{study.name}</h1>
            <StatusBadge status={status} />
            {study.is_mock && (
              <span className="rounded-full border border-warn/40 bg-[#fdf3e0] px-2.5 py-0.5 text-xs font-medium text-warn">
                Simulated
              </span>
            )}
          </div>
          {study.stimulus && (
            <p className="mt-2 max-w-2xl rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink-2">
              {study.stimulus}
            </p>
          )}
        </div>
        {status === "draft" || status === "failed" ? (
          <div className="text-right">
            <Button onClick={run}>Run study</Button>
            {estimate && (
              <p className="num mt-2 text-xs text-ink-3">
                {estimate.respondent_calls} respondent calls ·{" "}
                {estimate.is_mock ? "free (mock)" : `≈ $${estimate.estimated_cost_usd.toFixed(2)}`}
                <br />
                {estimate.model}
              </p>
            )}
          </div>
        ) : null}
      </div>

      {error && <ErrorNote message={error} />}

      {/* ── Population View ── */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              {status === "running" ? "The panel is answering" : "The population"}
            </h2>
            <p className="text-sm text-ink-2">
              One dot per respondent{status === "running" ? " — filling live as answers arrive." : ". Click a dot to read their answers."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {status === "running" && job && (
              <span className="num text-sm text-ink-2">
                {job.progress} / {job.total} answers
              </span>
            )}
            {questions.length > 1 && (
              <select
                aria-label="Color dots by question"
                className="h-8 rounded-md border border-line bg-surface px-2 text-xs"
                value={colorQuestionId ?? ""}
                onChange={(e) => setColorQuestionId(e.target.value)}
              >
                {questions.map((q, i) => (
                  <option key={q.id} value={q.id}>
                    Q{i + 1}: {q.text.slice(0, 40)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            <PopulationGrid
              personas={personas}
              states={dotStates}
              selectedId={selectedPersonaId}
              onSelect={(pid) => setSelectedPersonaId(pid === selectedPersonaId ? null : pid)}
              running={status === "running"}
            />
            <GridLegend entries={legend} />
          </div>
          {selectedPersona && (
            <PersonaPanel
              persona={selectedPersona}
              verbatims={selectedVerbatims}
              onClose={() => setSelectedPersonaId(null)}
            />
          )}
        </div>
      </Card>

      {/* ── Results ── */}
      {results && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionTitle>Results</SectionTitle>
            <label className="flex items-center gap-2 text-sm text-ink-2">
              Break down by
              <select
                className="h-8 rounded-md border border-line bg-surface px-2 text-sm"
                value={crosstabBy}
                onChange={(e) => setCrosstabBy(e.target.value)}
              >
                <option value="">— none —</option>
                {CROSSTAB_DIMS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mb-2 flex gap-8">
            <Stat label="Respondents" value={String(results.n_respondents)} />
            <Stat label="Questions" value={String(results.questions.length)} />
          </div>

          <div className="space-y-6">
            {results.questions.map((qr, i) => (
              <QuestionCard key={qr.id} index={i} result={qr} studyId={study.id} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function QuestionCard({
  index,
  result,
  studyId,
}: {
  index: number;
  result: QuestionResult;
  studyId: string;
}) {
  const [showVerbatims, setShowVerbatims] = useState(false);
  const [themes, setThemes] = useState(result.themes);
  const [themesLoading, setThemesLoading] = useState(false);
  const [themesError, setThemesError] = useState<string | null>(null);

  async function summarize() {
    setThemesLoading(true);
    setThemesError(null);
    try {
      setThemes(await api.generateThemes(studyId, result.id));
    } catch (e) {
      setThemesError((e as Error).message);
    } finally {
      setThemesLoading(false);
    }
  }

  return (
    <Card className="p-6">
      <div className="mb-4">
        <span className="text-xs font-medium uppercase tracking-wide text-ink-3">
          Q{index + 1} · {result.kind.replaceAll("_", " ")}
          {result.distribution.errors > 0 && (
            <span className="ml-2 text-warn">
              {result.distribution.errors} unusable answer{result.distribution.errors > 1 ? "s" : ""} excluded
            </span>
          )}
        </span>
        <h3 className="mt-0.5 text-base font-semibold">{result.text}</h3>
      </div>

      {(result.kind === "single" || result.kind === "multi") && result.options && (
        <OptionBars distribution={result.distribution} options={result.options} />
      )}
      {result.kind === "likert" && (
        <LikertBars distribution={result.distribution} scaleMax={result.scale_max ?? 5} />
      )}
      {result.kind === "pairwise" && result.ab && <WinRate ab={result.ab} />}
      {result.kind === "van_westendorp" && result.van_westendorp && (
        <VanWestendorpChart vw={result.van_westendorp} />
      )}
      {result.kind === "open" && (
        <div className="space-y-4">
          {themes ? (
            <div className="space-y-3">
              {themes.themes.map((t) => (
                <div key={t.name} className="rounded-md border border-line bg-paper px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold">{t.name}</span>
                    <span className="num text-xs text-ink-3">~{t.approx_share}%</span>
                  </div>
                  <p className="mt-0.5 text-sm text-ink-2">{t.description}</p>
                  {t.quotes.length > 0 && (
                    <p className="mt-1.5 text-sm italic text-ink-2">“{t.quotes[0]}”</p>
                  )}
                </div>
              ))}
              {themes.overall_sentiment && (
                <p className="text-sm text-ink-2">{themes.overall_sentiment}</p>
              )}
            </div>
          ) : (
            <Button variant="secondary" onClick={summarize} disabled={themesLoading}>
              {themesLoading ? "Summarizing…" : "Summarize themes"}
            </Button>
          )}
          {themesError && <ErrorNote message={themesError} />}
          <details>
            <summary className="cursor-pointer text-xs font-medium text-ultra hover:text-ultra-deep">
              All responses ({(result.distribution.texts ?? []).length})
            </summary>
            <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">
              {(result.distribution.texts ?? []).map((t, i) => (
                <li key={i} className="rounded-md bg-paper px-3 py-2 text-sm text-ink-2">
                  “{t}”
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}

      {result.crosstab && result.kind !== "open" && result.kind !== "van_westendorp" && (
        <div className="mt-6 border-t border-line pt-4">
          <h4 className="mb-3 text-sm font-medium text-ink-2">
            By {result.crosstab.dimension.replaceAll("_", " ")}
          </h4>
          <CrosstabStacks
            segments={result.crosstab.segments}
            options={result.options ?? []}
            kind={result.kind}
            scaleMax={result.scale_max}
          />
        </div>
      )}

      {result.kind !== "open" && result.verbatims.some((v) => "reason" in v.answer) && (
        <div className="mt-4 border-t border-line pt-3">
          <button
            className="text-xs font-medium text-ultra hover:text-ultra-deep"
            onClick={() => setShowVerbatims((s) => !s)}
          >
            {showVerbatims ? "Hide" : "Show"} individual reasons
          </button>
          {showVerbatims && (
            <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
              {result.verbatims
                .filter((v) => typeof v.answer.reason === "string")
                .map((v, i) => (
                  <li key={i} className="text-sm text-ink-2">
                    <span className="font-medium text-ink">{String(extractValue(v.answer) ?? "")}</span>{" "}
                    — “{String(v.answer.reason)}”
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function extractValue(a: Record<string, unknown>): string | number | undefined {
  if (typeof a.choice === "string") return a.choice;
  if (typeof a.rating === "number") return a.rating;
  if (Array.isArray(a.choices)) return a.choices.join(", ");
  if (typeof a.text === "string") return "text";
  return undefined;
}
