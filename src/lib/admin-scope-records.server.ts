function romeMidnight(day: string): string {
  const utc = new Date(`${day}T00:00:00Z`);
  const zone = new Intl.DateTimeFormat("en", { timeZone: "Europe/Rome", timeZoneName: "longOffset" }).formatToParts(utc).find((part) => part.type === "timeZoneName")?.value;
  const offset = zone?.match(/^GMT([+-])(\d{2}):(\d{2})$/);
  if (!offset) throw new Error("Fuso orario non disponibile");
  const minutes = (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === "+" ? 1 : -1);
  return new Date(utc.getTime() - minutes * 60_000).toISOString();
}

/** An exclusive upper bound ensures all of the last Rome day is included. */
export function adminPeriodInstants(from: string, to: string): { from: string; to: string } {
  const next = new Date(`${to}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return { from: romeMidnight(from), to: romeMidnight(next.toISOString().slice(0, 10)) };
}