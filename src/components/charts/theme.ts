/** Chart colours come from the CSS tokens so they follow light and dark mode. */
export const VIZ = {
  pos: "var(--viz-pos)",
  neg: "var(--viz-neg)",
  flat: "var(--viz-zero)",
  cat: ["var(--viz-1)"],
  grid: "var(--viz-grid)",
  axis: "var(--viz-axis)",
  zero: "var(--viz-zero)",
  surface: "var(--surface)",
};
export const axisProps = { stroke: VIZ.axis, tick: { fill: VIZ.axis, fontSize: 13 }, tickLine: false, axisLine: false } as const;

/** Background for a profit/loss heat cell; `strength` is 0–1. */
export const heat = (pnl: number, strength: number) =>
  `color-mix(in oklab, ${pnl >= 0 ? "#0b7a55" : "#c04a26"} ${Math.round(45 + 55 * strength)}%, ${pnl >= 0 ? "#1d3d32" : "#4a2a20"})`;
