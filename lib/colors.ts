/** Chart color assignment. Categorical hues are assigned by option index in
 * fixed order (never cycled); Likert ratings use one sequential blue ramp. */

export const SERIES = [
  "#3454d1",
  "#1baf7a",
  "#eda100",
  "#008300",
  "#4a3aa7",
  "#e34948",
  "#e87ba4",
  "#eb6834",
];

/** Sequential blue ramp (light -> dark), used for ordered scales. */
export const SEQ_BLUE = [
  "#b7d3f6",
  "#86b6ef",
  "#5598e7",
  "#3454d1",
  "#2a48b4",
  "#24398f",
  "#1a2b6d",
];

export function seriesColor(index: number): string {
  // Beyond 8 options fold into a neutral — never invent hues.
  return index < SERIES.length ? SERIES[index] : "#8b8fa3";
}

export function likertColor(rating: number, scaleMax: number): string {
  const ramp =
    scaleMax <= 5 ? [SEQ_BLUE[0], SEQ_BLUE[1], SEQ_BLUE[2], SEQ_BLUE[3], SEQ_BLUE[5]] : SEQ_BLUE;
  const i = Math.min(Math.max(rating - 1, 0), ramp.length - 1);
  return ramp[i];
}

/** Map a respondent's answer value to a dot color for the Population View. */
export function answerColor(
  value: string | number | undefined,
  question: { kind: string; options: string[] | null; scale_max: number | null } | null,
): string {
  if (value === undefined || question === null) return "var(--line)";
  if (question.kind === "likert" && typeof value === "number") {
    return likertColor(value, question.scale_max ?? 5);
  }
  if (question.options) {
    const idx = question.options.indexOf(String(value));
    if (idx >= 0) return seriesColor(idx);
  }
  return "#8b8fa3";
}
