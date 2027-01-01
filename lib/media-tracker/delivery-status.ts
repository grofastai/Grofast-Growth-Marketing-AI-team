// Company-wide and per-client roll-ups (Branding or Ads) for the Overview Dashboard's
// Monthly Progress ring and Client Delivery Status table. Kept out of
// lib/media-tracker/overview.ts because these operate on the full ContentItem/ClientTarget
// shape (client_name, posts, posted_branding/posted_ads) rather than that module's
// narrower, content-agnostic OverviewItem — same reasoning that keeps
// pipeline-transitions.ts and schedule.ts as separate modules.

export type DeliveryKind = 'branding' | 'ads'

// Structural, minimal input types — the real ContentItem/ClientTarget (in
// media-tracker-client.tsx) are supersets and assign to these without conversion,
// mirroring the pattern used by lib/media-tracker/overview.ts's OverviewItem.
export type DeliveryItem = {
  id: string
  client_name: string
  content_type: 'video' | 'poster'
  status: 'scripting' | 'voiceover' | 'design' | 'ready_to_edit' | 'edited'
    | 'on_review' | 'branding_ready' | 'ads_ready' | 'posted' | 'cancelled'
  posted_branding: boolean
  posted_ads: boolean
  posts: { posted_date: string; platform: string }[]
}
export type DeliveryClientTarget = {
  client_name: string
  kind: DeliveryKind
  content_type: 'video' | 'poster'
  month: string // 'YYYY-MM'
  target: number
}

export type DeliveryStatus = 'on_track' | 'behind' | 'completed'

export type MonthlyRollup = { target: number; completed: number; remaining: number; completionPct: number }
export type ClientDeliveryRow = {
  client: string
  target: number
  published: number
  editing: number
  readyToPublish: number
  remaining: number
  completionPct: number
  status: DeliveryStatus
}

// Internal brands pin to the top of every client list (same order as
// INTERNAL_BRANDS in lib/utils/client-options.ts — a local copy keeps this module
// dependency-free, like the other lib/media-tracker modules).
const PINNED_CLIENTS = ['GROFAST DIGITAL', 'KARTHICK BRANDS', 'GROFAST AI']

function normName(s: string): string { return s.trim().replace(/\s+/g, ' ').toLowerCase() }

// Optional active-client roster. When given: every roster client gets a row (even a brand
// new one with no content or target yet, so its target can be set), and anything not on
// the roster (Past clients, stray names) is left out of both the rows and the rollup.
// Matching is whitespace/case-insensitive. Omitted = the old behaviour (derive clients
// from the items/targets themselves).
export type DeliveryRoster = string[]

function rosterLookup(roster: DeliveryRoster | undefined): ((name: string) => string | null) | null {
  if (!roster) return null
  const byNorm = new Map<string, string>()
  for (const n of roster) { const t = n?.trim(); if (t && !byNorm.has(normName(t))) byNorm.set(normName(t), t) }
  return name => byNorm.get(normName(name)) ?? null
}

function pinnedThenAlpha(a: string, b: string): number {
  const ia = PINNED_CLIENTS.indexOf(a.toUpperCase()), ib = PINNED_CLIENTS.indexOf(b.toUpperCase())
  if (ia !== -1 || ib !== -1) return (ia === -1 ? Infinity : ia) - (ib === -1 ? Infinity : ib)
  return a.localeCompare(b)
}

const READY_STATUS: Record<DeliveryKind, DeliveryItem['status']> = {
  branding: 'branding_ready',
  ads: 'ads_ready',
}

function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

// How far into `month` `today` is, as a 0-100 percentage. A month entirely before today's
// month is fully elapsed (100); a month entirely after is not yet started (0) — so viewing
// a past or future month never produces a nonsensical "behind" reading.
export function monthElapsedPct(today: string, month: string): number {
  const todayMonth = today.slice(0, 7)
  if (todayMonth > month) return 100
  if (todayMonth < month) return 0
  const dayOfMonth = Number(today.slice(8, 10))
  return (dayOfMonth / daysInMonth(month)) * 100
}

// Completed once Published >= Target (and Target > 0). Otherwise On Track when completion%
// keeps pace with the % of the month elapsed so far; Behind when it trails. A zero target
// reads as On Track with nothing published (nothing owed yet) or Completed once anything
// has been published against it (there was nothing to fall behind on).
export function paceStatus(completionPct: number, elapsedPct: number, target: number, published: number): DeliveryStatus {
  if (target === 0) return published > 0 ? 'completed' : 'on_track'
  if (published >= target) return 'completed'
  return completionPct >= elapsedPct ? 'on_track' : 'behind'
}

function completionPctOf(published: number, target: number): number {
  if (target === 0) return published > 0 ? 100 : 0
  return (published / target) * 100
}

// Was this item published (to Branding or Ads, per `kind`) within `month`?
function publishedInMonth(item: DeliveryItem, kind: DeliveryKind, month: string): boolean {
  const postedFlag = kind === 'ads' ? item.posted_ads : item.posted_branding
  if (!postedFlag) return false
  return item.posts.some(p => p.posted_date.slice(0, 7) === month)
}

// contentType narrows to just 'video' or 'poster' (targets and items alike); omitted or
// undefined combines both, matching the Client Delivery Status table's default view.
export function computeMonthlyRollup(
  items: DeliveryItem[], clientTargets: DeliveryClientTarget[], month: string, kind: DeliveryKind,
  contentType?: 'video' | 'poster', roster?: DeliveryRoster,
): MonthlyRollup {
  const onRoster = rosterLookup(roster)
  const scopedItems = items.filter(i => (!contentType || i.content_type === contentType) && (!onRoster || onRoster(i.client_name) !== null))
  const scopedTargets = clientTargets.filter(t => (!contentType || t.content_type === contentType) && (!onRoster || onRoster(t.client_name) !== null))
  const target = scopedTargets
    .filter(t => t.kind === kind && t.month === month)
    .reduce((sum, t) => sum + t.target, 0)
  const completed = scopedItems.filter(i => i.status !== 'cancelled' && publishedInMonth(i, kind, month)).length
  const remaining = Math.max(target - completed, 0)
  return { target, completed, remaining, completionPct: completionPctOf(completed, target) }
}

export function computeClientDeliveryStatus(
  items: DeliveryItem[], clientTargets: DeliveryClientTarget[], month: string, today: string, kind: DeliveryKind,
  contentType?: 'video' | 'poster', roster?: DeliveryRoster,
): ClientDeliveryRow[] {
  const onRoster = rosterLookup(roster)
  // With a roster, every item/target is re-keyed to its roster spelling so a case or
  // spacing difference in client_name can't split one client into two rows.
  const canon = (name: string) => onRoster ? onRoster(name) : name
  const scopedItems = items
    .filter(i => !contentType || i.content_type === contentType)
    .flatMap(i => { const c = canon(i.client_name); return c === null ? [] : [{ ...i, client_name: c }] })
  const scopedTargets = clientTargets
    .filter(t => !contentType || t.content_type === contentType)
    .flatMap(t => { const c = canon(t.client_name); return c === null ? [] : [{ ...t, client_name: c }] })
  const readyStatus = READY_STATUS[kind]

  const clients = new Set<string>()
  if (onRoster) for (const n of roster!) { const c = onRoster(n); if (c) clients.add(c) }
  for (const i of scopedItems) if (i.status !== 'cancelled') clients.add(i.client_name)
  for (const t of scopedTargets) if (t.kind === kind && t.month === month) clients.add(t.client_name)

  const elapsedPct = monthElapsedPct(today, month)

  return Array.from(clients).map(client => {
    const clientItems = scopedItems.filter(i => i.client_name === client && i.status !== 'cancelled')
    const target = scopedTargets
      .filter(t => t.client_name === client && t.kind === kind && t.month === month)
      .reduce((sum, t) => sum + t.target, 0)
    const published = clientItems.filter(i => publishedInMonth(i, kind, month)).length
    const editing = clientItems.filter(i => i.status === 'ready_to_edit' || i.status === 'edited').length
    const readyToPublish = clientItems.filter(i => i.status === readyStatus).length
    const remaining = Math.max(target - published, 0)
    const completionPct = completionPctOf(published, target)
    return {
      client, target, published, editing, readyToPublish, remaining, completionPct,
      status: paceStatus(completionPct, elapsedPct, target, published),
    }
  }).sort((a, b) => pinnedThenAlpha(a.client, b.client))
}
