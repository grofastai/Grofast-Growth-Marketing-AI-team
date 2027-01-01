// Laptops have no GPS — their location is a Wi-Fi/IP estimate that can land ~1 km off
// even when the person is at their desk. The browser reports how unsure each reading is
// (coords.accuracy, metres), so the office check gives that much benefit of the doubt,
// capped so a very vague reading (city-level IP guess) can't pass from across town.
export const MAX_ACCURACY_ALLOWANCE = 1500

// Passes when the office radius overlaps the reading's accuracy circle.
export function withinOffice(distMeters: number, accuracyMeters: number | null | undefined, radius: number): boolean {
  const allowance = Math.min(Math.max(accuracyMeters ?? 0, 0), MAX_ACCURACY_ALLOWANCE)
  return distMeters <= radius + allowance
}
