export function formatKm(meters: number): string {
  // Round to the nearest 100 m first so values like 950 m render as "1.0 km"
  // instead of "0.9 km" (0.95 is not exactly representable in IEEE-754).
  const km = Math.round(meters / 100) / 10;
  return `${km.toFixed(1)} km`;
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

function secondsToClock(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/**
 * legSeconds[i] = drive seconds from ordered point i to ordered point i+1.
 * Returns the arrival clock time at each point after the start (length = legSeconds.length).
 */
export function computeEtas(
  legSeconds: number[],
  startClock = "09:00",
  serviceMinutes = 5,
): string[] {
  const [h, m] = startClock.split(":").map(Number);
  let t = h * 3600 + m * 60;
  const etas: string[] = [];
  for (let i = 0; i < legSeconds.length; i++) {
    t += legSeconds[i];
    etas.push(secondsToClock(t));
    if (i < legSeconds.length - 1) t += serviceMinutes * 60;
  }
  return etas;
}
