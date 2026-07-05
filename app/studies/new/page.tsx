"use client";

/** Study composer: stimulus + question blocks + mitigation toggles. */

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, type Panel, type QuestionKind } from "@/lib/api";
import { Button, Card, ErrorNote, Field, inputCls } from "@/components/ui";

type DraftQuestion = {
  kind: QuestionKind;
  text: string;
  optionsText: string; // one per line
  scale_max: number;
};

const KIND_META: Record<QuestionKind, { label: string; hint: string }> = {
  single: { label: "Single choice", hint: "Respondent picks exactly one option." },
  multi: { label: "Multiple choice", hint: "Zero or more options — none is a valid answer." },
  likert: { label: "Likert scale", hint: "Agreement rating, 1–5 or 1–7." },
  open: { label: "Open text", hint: "Free answer in the persona's voice." },
  pairwise: { label: "A / B comparison", hint: "Exactly two alternatives; order is randomized per respondent." },
  van_westendorp: { label: "Price sensitivity", hint: "Van Westendorp's four price questions about the stimulus." },
};

function emptyQuestion(): DraftQuestion {
  return { kind: "single", text: "", optionsText: "", scale_max: 5 };
}

export default function NewStudyPage() {
  return (
    <Suspense>
      <Composer />
    </Suspense>
  );
}

function Composer() {
  const router = useRouter();
  const preselected = useSearchParams().get("panel");

  const [panels, setPanels] = useState<Panel[]>([]);
  const [panelId, setPanelId] = useState(preselected ?? "");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("survey");
  const [stimulus, setStimulus] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [mitigations, setMitigations] = useState({
    indifference_priming: true,
    budget_reminder: true,
    shuffle_options: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .panels()
      .then((all) => {
        const ready = all.filter((p) => p.status === "ready");
        setPanels(ready);
        if (!preselected && ready.length > 0) setPanelId(ready[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, [preselected]);

  function update(i: number, patch: Partial<DraftQuestion>) {
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  }

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const payload = questions.map((q) => {
        const options = q.optionsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          kind: q.kind,
          text: q.text.trim(),
          options: ["single", "multi", "pairwise"].includes(q.kind) ? options : undefined,
          scale_max: q.kind === "likert" ? q.scale_max : undefined,
        };
      });
      for (const [i, q] of payload.entries()) {
        if (!q.text && questions[i].kind !== "van_westendorp")
          throw new Error(`Question ${i + 1} has no text.`);
        if (q.kind === "single" || q.kind === "multi") {
          if (!q.options || q.options.length < 2)
            throw new Error(`Question ${i + 1} needs at least two options (one per line).`);
        }
        if (q.kind === "pairwise" && (!q.options || q.options.length !== 2))
          throw new Error(`Question ${i + 1} needs exactly two options (one per line).`);
        if (q.kind === "van_westendorp" && !q.text) q.text = "Price sensitivity";
      }
      const study = await api.createStudy({
        panel_id: panelId,
        name: name.trim() || "Untitled study",
        kind,
        stimulus: stimulus.trim() || undefined,
        questions: payload,
        mitigations,
      });
      router.push(`/studies/${study.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Compose a study</h1>
        <p className="mt-1 text-sm text-ink-2">
          Every persona in the panel answers every question, one model call each.
        </p>
      </div>

      {panels.length === 0 ? (
        <ErrorNote
          message="No ready panels."
          hint="Generate a panel first — a study needs a population to run against."
        />
      ) : (
        <>
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Study name">
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Concept test — Brew Zero" />
            </Field>
            <Field label="Panel">
              <select className={inputCls} value={panelId} onChange={(e) => setPanelId(e.target.value)}>
                {panels.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.country}, n={p.size})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Study type">
              <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="survey">Survey</option>
                <option value="ad_test">Ad copy test</option>
                <option value="concept">Product concept</option>
                <option value="price">Price test</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="Stimulus (optional)"
                hint="Ad copy, a concept description, or a priced offer. Shown to every respondent before the questions."
              >
                <textarea className={`${inputCls} h-24 py-2`} value={stimulus} onChange={(e) => setStimulus(e.target.value)} />
              </Field>
            </div>
          </Card>

          <div className="space-y-4">
            {questions.map((q, i) => (
              <Card key={i} className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Question {i + 1}</span>
                  {questions.length > 1 && (
                    <button
                      className="text-xs text-ink-3 hover:text-ink"
                      onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
                  <Field label="Type" hint={KIND_META[q.kind].hint}>
                    <select
                      className={inputCls}
                      value={q.kind}
                      onChange={(e) => update(i, { kind: e.target.value as QuestionKind })}
                    >
                      {Object.entries(KIND_META).map(([value, meta]) => (
                        <option key={value} value={value}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={q.kind === "van_westendorp" ? "Label (internal)" : "Question text"}>
                    <input
                      className={inputCls}
                      value={q.text}
                      onChange={(e) => update(i, { text: e.target.value })}
                      placeholder={
                        q.kind === "likert"
                          ? "This product fits my lifestyle."
                          : q.kind === "van_westendorp"
                            ? "Price sensitivity"
                            : "How likely are you to…?"
                      }
                    />
                  </Field>
                </div>
                {["single", "multi", "pairwise"].includes(q.kind) && (
                  <Field
                    label={q.kind === "pairwise" ? "The two alternatives (A and B)" : "Options — one per line"}
                  >
                    <textarea
                      className={`${inputCls} h-24 py-2 font-mono text-[13px]`}
                      value={q.optionsText}
                      onChange={(e) => update(i, { optionsText: e.target.value })}
                      placeholder={q.kind === "pairwise" ? "Headline A\nHeadline B" : "Yes\nNo\nNot sure"}
                    />
                  </Field>
                )}
                {q.kind === "likert" && (
                  <Field label="Scale">
                    <select
                      className={`${inputCls} max-w-40`}
                      value={q.scale_max}
                      onChange={(e) => update(i, { scale_max: Number(e.target.value) })}
                    >
                      <option value={5}>1 – 5</option>
                      <option value={7}>1 – 7</option>
                    </select>
                  </Field>
                )}
              </Card>
            ))}
            <Button variant="secondary" onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}>
              Add question
            </Button>
          </div>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Bias mitigations</h3>
            <p className="text-xs text-ink-3">
              On by default. Toggle off to measure their effect — that comparison is an
              experiment in itself.
            </p>
            {(
              [
                ["indifference_priming", "Indifference priming", "Remind respondents that rejection and apathy are normal."],
                ["budget_reminder", "Budget reminder", "Restate the persona's income constraints for purchase-intent questions."],
                ["shuffle_options", "Shuffle options", "Randomize answer order per respondent to remove position bias."],
              ] as const
            ).map(([key, label, hint]) => (
              <label key={key} className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={mitigations[key]}
                  onChange={(e) => setMitigations((m) => ({ ...m, [key]: e.target.checked }))}
                  className="mt-1 accent-(--ultra)"
                />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-ink-3">{hint}</span>
                </span>
              </label>
            ))}
          </Card>

          {error && <ErrorNote message={error} />}
          <div className="flex justify-end">
            <Button onClick={submit} disabled={submitting || !panelId}>
              {submitting ? "Creating…" : "Create study"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
