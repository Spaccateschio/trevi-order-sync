export type TareCounts = Record<string, number>;
export function changeTareCount(counts: TareCounts, id: string, delta: number): TareCounts {
  const next = { ...counts };
  const otherCount = Object.entries(counts).reduce((sum, [key, count]) => sum + (key === id ? 0 : count), 0);
  const count = Math.max(0, Math.min(999 - otherCount, (counts[id] ?? 0) + delta));
  if (count) next[id] = count;
  else delete next[id];
  return next;
}
export function summedTares(counts: TareCounts, weights: Record<string, number>) {
  const selected = Object.entries(counts).filter(([id, count]) => count > 0 && Number.isFinite(weights[id]) && (weights[id] ?? 0) > 0);
  return {
    totalKg: Math.round(selected.reduce((sum, [id, count]) => sum + (weights[id] ?? 0) * count, 0) * 10000) / 10000,
    containers: selected.reduce((sum, [, count]) => sum + count, 0),
    tareId: selected.length === 1 && selected[0]?.[0] !== "other" ? selected[0]?.[0] ?? null : null,
  };
}
