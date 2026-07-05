/** Typed client for the Quorum backend. All calls go through the Next.js
 * rewrite (/api/* -> FastAPI), so there is a single origin. */

export type Panel = {
  id: string;
  name: string;
  country: string;
  size: number;
  seed: number;
  distribution_version: string;
  status: "draft" | "generating" | "ready" | "failed";
  created_at: string;
};

export type Persona = {
  id: string;
  draw_index: number;
  demographics: Record<string, string | number>;
  profile: {
    name?: string | null;
    occupation?: string | null;
    household?: string | null;
    values?: string[];
    media_diet?: string[];
    spending_style?: string | null;
    counter_stereotypical_traits?: string[];
    life_context?: string | null;
  } | null;
};

export type QuestionKind =
  | "single"
  | "multi"
  | "likert"
  | "open"
  | "pairwise"
  | "van_westendorp";

export type Question = {
  id: string;
  position: number;
  kind: QuestionKind;
  text: string;
  options: string[] | null;
  scale_max: number | null;
};

export type Study = {
  id: string;
  panel_id: string;
  name: string;
  kind: string;
  stimulus: string | null;
  mitigations: Record<string, boolean>;
  status: "draft" | "running" | "complete" | "failed";
  is_mock: boolean;
  created_at: string;
};

export type Job = {
  id: string;
  kind: string;
  target_id: string;
  status: "pending" | "running" | "complete" | "failed";
  progress: number;
  total: number;
  detail: {
    answers?: Record<
      string, // persona id
      Record<string, { status: string; value?: string | number }> // question id -> summary
    >;
  } | null;
  error: string | null;
};

export type CostEstimate = {
  respondent_calls: number;
  estimated_input_tokens: number;
  estimated_output_tokens: number;
  estimated_cost_usd: number;
  model: string;
  is_mock: boolean;
};

export type Distribution = {
  n: number;
  errors: number;
  counts?: Record<string, number>;
  percentages?: Record<string, number>;
  mean?: number | null;
  top_box?: number | null;
  texts?: string[];
  medians?: Record<string, number | null>;
};

export type ThemeSummary = {
  themes: {
    name: string;
    description: string;
    approx_share: number;
    quotes: string[];
  }[];
  overall_sentiment?: string;
};

export type QuestionResult = {
  id: string;
  kind: QuestionKind;
  text: string;
  options: string[] | null;
  scale_max: number | null;
  themes: ThemeSummary | null;
  distribution: Distribution;
  verbatims: { persona_id: string; answer: Record<string, unknown> }[];
  crosstab?: {
    dimension: string;
    segments: Record<string, Distribution>;
  };
  ab?: {
    option_a: string;
    option_b: string;
    n: number;
    win_rate_a: number | null;
    ci95: [number, number] | null;
  };
  van_westendorp?: {
    prices: number[];
    curves: Record<string, number[]>;
    intersections: Record<string, number | null>;
  };
};

export type StudyResults = {
  study: Study;
  questions: QuestionResult[];
  n_respondents: number;
};

export type CountryInfo = {
  code: string;
  version: string;
  marginals: Record<string, Record<string, number>>;
  conditionals: Record<
    string,
    { by: string; tables: Record<string, Record<string, number>> }
  >;
};

export type PerOption = {
  option: string;
  real: number;
  synthetic: number;
  error: number;
};

export type ValidationQuestionMetrics = {
  text: string;
  kind: string;
  options: string[];
  n_synthetic: number;
  per_option: PerOption[];
  pearson: number | null;
  spearman: number | null;
  mae: number | null;
  jsd: number | null;
  segments: Record<string, Record<string, { mae: number | null; n: number }>>;
};

export type ValidationMetrics = {
  per_question: ValidationQuestionMetrics[];
  overall: {
    n_questions: number;
    pearson: number | null;
    spearman: number | null;
    mae: number | null;
    jsd: number | null;
  };
  calibration: {
    n_train_points: number;
    n_test_points: number;
    test_mae_before: number | null;
    test_mae_linear: number | null;
    test_mae_isotonic: number | null;
    linear: { slope: number; intercept: number };
  } | null;
  scatter: { question: string; synthetic: number; real: number }[];
};

export type ValidationStudy = {
  id: string;
  name: string;
  panel_id: string;
  study_id: string | null;
  country: string;
  ground_truth: { questions: { text: string; kind: string }[] };
  metrics: ValidationMetrics | null;
  status: "draft" | "running" | "complete" | "failed";
  created_at: string;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      /* keep the status text */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{ status: string; mock_llm: boolean; api_key_configured: boolean }>(
      "/api/health",
    ),
  countries: () => request<CountryInfo[]>("/api/panels/countries"),
  panels: () => request<Panel[]>("/api/panels"),
  panel: (id: string) => request<Panel>(`/api/panels/${id}`),
  personas: (panelId: string) =>
    request<Persona[]>(`/api/panels/${panelId}/personas`),
  createPanel: (body: {
    name: string;
    country: string;
    size: number;
    seed?: number;
    overrides?: Record<string, Record<string, number>>;
    psychographic_notes?: string;
  }) => request<Job>("/api/panels", { method: "POST", body: JSON.stringify(body) }),

  studies: () => request<Study[]>("/api/studies"),
  study: (id: string) => request<Study>(`/api/studies/${id}`),
  studyQuestions: (id: string) => request<Question[]>(`/api/studies/${id}/questions`),
  createStudy: (body: {
    panel_id: string;
    name: string;
    kind: string;
    stimulus?: string;
    questions: {
      kind: QuestionKind;
      text: string;
      options?: string[];
      scale_max?: number;
    }[];
    mitigations?: Record<string, boolean>;
  }) => request<Study>("/api/studies", { method: "POST", body: JSON.stringify(body) }),
  estimate: (studyId: string) =>
    request<CostEstimate>(`/api/studies/${studyId}/estimate`),
  runStudy: (studyId: string) =>
    request<Job>(`/api/studies/${studyId}/run`, { method: "POST" }),
  results: (studyId: string, crosstabBy?: string) =>
    request<StudyResults>(
      `/api/studies/${studyId}/results${crosstabBy ? `?crosstab_by=${crosstabBy}` : ""}`,
    ),
  job: (id: string) => request<Job>(`/api/jobs/${id}`),
  generateThemes: (studyId: string, questionId: string) =>
    request<ThemeSummary>(`/api/studies/${studyId}/questions/${questionId}/themes`, {
      method: "POST",
    }),

  validations: () => request<ValidationStudy[]>("/api/validation"),
  validation: (id: string) => request<ValidationStudy>(`/api/validation/${id}`),
  createValidation: async (name: string, panelId: string, file: File) => {
    const form = new FormData();
    form.append("name", name);
    form.append("panel_id", panelId);
    form.append("file", file);
    const res = await fetch("/api/validation", { method: "POST", body: form });
    if (!res.ok) {
      let message = `${res.status} ${res.statusText}`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body.detail) message = body.detail;
      } catch {
        /* keep status text */
      }
      throw new ApiError(res.status, message);
    }
    return (await res.json()) as Job;
  },
};

/** Poll a job until it completes or fails. */
export async function pollJob(
  jobId: string,
  onTick: (job: Job) => void,
  intervalMs = 900,
): Promise<Job> {
  for (;;) {
    const job = await api.job(jobId);
    onTick(job);
    if (job.status === "complete" || job.status === "failed") return job;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
