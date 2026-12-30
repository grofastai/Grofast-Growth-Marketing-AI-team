// Punithrajan (GF010) Dec 12, 2026 gap fill, per admin's list. Silver Zoom = ANURADHA SILVERZONE, SKB = SKB SILKS & READYMADES, PN = PN CONSTRUCTION.
//   Late Login 9:30-10:17 | (existing Tiny Hearts "Parents meeting" 10:17-11:26 kept) | Silverzone Cinematic 11:26-12:00, 12:00-12:38
//   SKB Cinematic 12:38-13:18, Cinematic 2 13:18-14:00 | Lunch 14:00-15:04 | PN Everything cinematic 15:04-16:14
//   Drive download (other, GROFAST DIGITAL) 16:14-16:32 | PN Hipe cinematic 16:32-18:46 | Early Logoff 18:46-19:00
// Rows are saved to scripts/backup-punith-dec12-fill.json before writing. Idempotent.
// Run: npx tsx scripts/fix-punith-dec12-fill.ts          (dry run)
//      npx tsx scripts/fix-punith-dec12-fill.ts --apply  (writes)
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import * as fs from 'fs'
import { calcNetWorkHours, findEntryOverlap, breakCapError } from '../lib/utils/work-hours'

const APPLY = process.argv.includes('--apply')
const BACKUP = 'scripts/backup-punith-dec12-fill.json'
for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } })

type E = Record<string, any>
const hrs = (s: string, e: string) => { const [a, b] = s.split(':').map(Number); const [c, d] = e.split(':').map(Number); return Math.round(((c * 60 + d) - (a * 60 + b)) / 60 * 100) / 100 }

// client_id values match what Punith's existing entries for the same client already carry.
const CLIENT_ID: Record<string, string | null> = {
  'GROFAST DIGITAL': '7cece74a-473c-4cab-a85e-e7d71161a75d',
  'PN CONSTRUCTION': '26167fa8-ea7f-49f7-b95f-bc41c7100aab',
  'SKB SILKS & READYMADES': '80428a61-27cf-4b50-b4c4-577745d75ca9',
  'ANURADHA SILVERZONE': null,
}
const KB = 'KARTHICK BRANDS'

function edit(date: string, title: string, client: string, s: string, e: string, videoType = 'INSTAGRAM REELS'): E {
  return {
    id: randomUUID(), notes: '', title, _brand: '', start_time: s, end_time: e, client_id: CLIENT_ID[client] ?? null,
    is_rework: false, revisions: 0, task_type: 'edit', date_given: date, video_link: '', video_type: videoType,
    client_name: client, _client_type: client, date_finished: date, drive_updated: false, _custom_client: '', _overlap_hours: 0,
    duration_hours: hrs(s, e), editing_videos: [], linked_to_date: null, screenshot_url: '', video_duration: '', video_uploaded: null,
    hooks_completed: 0, linked_to_title: null, participant_ids: [], linked_to_client: null,
  }
}
function shoot(title: string, client: string, s: string, e: string, location = ''): E {
  const h = hrs(s, e)
  return {
    id: randomUUID(), notes: location ? `Location: ${location}` : '', title, _brand: '', start_time: s, end_time: e, _location: location,
    client_id: CLIENT_ID[client] ?? null, task_type: 'shoot', _shop_name: '', video_link: '', client_name: client, _client_type: client,
    _drone_hours: 0, _camera_hours: h, _travel_hours: 0, _custom_client: '', duration_hours: h, editing_videos: [], screenshot_url: '',
    video_uploaded: true, participant_ids: [],
  }
}
function brk(title: string, s: string, e: string): E {
  return {
    id: randomUUID(), title, start_time: s, end_time: e, client_id: null, task_type: 'break', video_link: '', client_name: 'Break',
    client_names: [], duration_hours: hrs(s, e), editing_videos: [], screenshot_url: '', video_uploaded: null, is_multi_client: false,
  }
}

function other(title: string, client: string, s: string, e: string): E {
  return {
    id: randomUUID(), notes: '', title, start_time: s, end_time: e, client_id: CLIENT_ID[client] ?? null, task_type: 'other', video_link: '',
    client_name: client, client_names: [client], duration_hours: hrs(s, e), editing_videos: [], screenshot_url: '', video_uploaded: null,
    is_multi_client: false, participant_ids: [],
  }
}
const D12 = '2026-12-12'
const SZ = 'ANURADHA SILVERZONE', SKB = 'SKB SILKS & READYMADES', PN = 'PN CONSTRUCTION'
const ADD: Record<string, E[]> = {
  [D12]: [
    brk('Late Login', '09:30', '10:17'),
    edit(D12, 'Cinematic', SZ, '11:26', '12:00', 'CINEMATIC'),
    edit(D12, 'Cinematic 2', SZ, '12:00', '12:38', 'CINEMATIC'),
    edit(D12, 'Cinematic', SKB, '12:38', '13:18', 'CINEMATIC'),
    edit(D12, 'Cinematic 2', SKB, '13:18', '14:00', 'CINEMATIC'),
    brk('Lunch Break', '14:00', '15:04'),
    edit(D12, 'Everything cinematic', PN, '15:04', '16:14', 'CINEMATIC'),
    other('Drive download', 'GROFAST DIGITAL', '16:14', '16:32'),
    edit(D12, 'Hipe cinematic', PN, '16:32', '18:46', 'CINEMATIC'),
    brk('Early Logoff', '18:46', '19:00'),
  ],
}
const same = (a: E, b: E) => a.task_type === b.task_type && a.title === b.title && a.start_time === b.start_time && a.end_time === b.end_time && a.client_name === b.client_name

const backup: Record<string, unknown> = fs.existsSync(BACKUP) ? JSON.parse(fs.readFileSync(BACKUP, 'utf8')) : {}
const save = (k: string, v: unknown) => { if (!(k in backup)) { backup[k] = v; fs.writeFileSync(BACKUP, JSON.stringify(backup, null, 1)) } }

async function main() {
  console.log(APPLY ? '*** APPLY MODE ***\n' : '*** DRY RUN — nothing is written (add --apply to write) ***\n')
  const { data: user, error: uErr } = await supabase.from('users').select('id, name, company_id, work_layout').eq('employee_id', 'GF010').single()
  if (uErr || !user) throw new Error(uErr?.message ?? 'user not found')
  const layout = (user.work_layout ?? undefined) as Parameters<typeof calcNetWorkHours>[1]
  console.log(`${user.name.trim()} (${user.id}) layout=${user.work_layout}\n`)

  // ── build + validate every day's final entry set before writing anything ─────────────
  const plan: Array<{ date: string; row: any; att: any; entries: E[]; added: number }> = []
  for (const [date, adds] of Object.entries(ADD)) {
    const { data: row, error } = await supabase.from('daily_updates').select('*').eq('user_id', user.id).eq('date', date).maybeSingle()
    if (error) throw new Error(`${date}: ${error.message}`)
    if (!row) throw new Error(`${date}: no daily_update row — this script only fills existing rows`)
    const { data: att, error: aErr } = await supabase.from('attendance_logs').select('*').eq('user_id', user.id).eq('date', date).maybeSingle()
    if (aErr) throw new Error(`${date} attendance: ${aErr.message}`)
    let entries: E[] = [...((row.work_entries ?? []) as E[])]


    let added = 0
    for (const a of adds) if (!entries.some(e => same(e, a))) { entries.push(a); added++ }

    const overlap = findEntryOverlap(entries as Parameters<typeof findEntryOverlap>[0])
    if (overlap) throw new Error(`${date}: ${overlap}`)
    for (const e of entries.filter(x => x.task_type === 'break' && !x._is_leave)) {
      const cap = breakCapError(e.title, e.duration_hours); if (cap) throw new Error(`${date}: ${cap}`)
    }
    plan.push({ date, row, att, entries, added })
  }

  // ── report ───────────────────────────────────────────────────────────────────────────
  for (const p of plan) {
    const wh = calcNetWorkHours(p.entries as Parameters<typeof calcNetWorkHours>[0], layout)
    const shoots = p.entries.filter(e => e.task_type === 'shoot').length
    const edits = p.entries.filter(e => e.task_type === 'edit' && !e.is_rework).length
    console.log(`${p.date}: +${p.added} entries  working_hours ${p.row.working_hours} -> ${wh}  shoots ${p.row.shoot_count} -> ${shoots}  edits ${p.row.editing_count} -> ${edits}`)
    for (const e of [...p.entries].sort((a, b) => a.start_time.localeCompare(b.start_time))) console.log(`    ${e.start_time}-${e.end_time} [${e.task_type}] ${e.client_name} / ${e.title}`)
  }
  if (!APPLY) return

  // ── write ────────────────────────────────────────────────────────────────────────────
  for (const p of plan) {
    const working_hours = calcNetWorkHours(p.entries as Parameters<typeof calcNetWorkHours>[0], layout)
    const changed = JSON.stringify(p.row.work_entries) !== JSON.stringify(p.entries)
    if (!changed) { console.log(`${p.date}: nothing to change`); continue }
    save(`daily_updates ${p.date}`, p.row)
    if (p.att) save(`attendance_logs ${p.date}`, p.att)
    const { error } = await supabase.from('daily_updates').update({
      work_entries: p.entries,
      working_hours: working_hours || null,
      shoot_count: p.entries.filter(e => e.task_type === 'shoot').length,
      editing_count: p.entries.filter(e => e.task_type === 'edit' && !e.is_rework).length,
    }).eq('id', p.row.id)
    if (error) throw new Error(`${p.date}: ${error.message}`)

    // mirror every break entry into the attendance row, as the app's own save does
    const breaks = p.entries.filter(e => e.task_type === 'break' && Number(e.duration_hours) > 0)
    const sessions = breaks.filter(e => e.start_time && e.end_time).map(e => ({ start: e.start_time, end: e.end_time, duration_mins: Math.round(Number(e.duration_hours) * 60), label: e.title || 'Break' }))
    const totalMins = breaks.reduce((s, e) => s + Math.round(Number(e.duration_hours) * 60), 0)
    if (p.att) {
      const { error: aErr } = await supabase.from('attendance_logs').update({ break_sessions: sessions, break_total_mins: totalMins }).eq('id', p.att.id)
      if (aErr) throw new Error(`${p.date} attendance: ${aErr.message}`)
    }
    console.log(`${p.date} ✅ written (${p.added} added), working_hours ${p.row.working_hours} -> ${working_hours}, attendance breaks ${totalMins} min`)
  }

  // ── verify from the database ─────────────────────────────────────────────────────────
  console.log('\n── verify ──')
  for (const date of Object.keys(ADD)) {
    const { data: d } = await supabase.from('daily_updates').select('working_hours, shoot_count, editing_count, work_entries').eq('user_id', user.id).eq('date', date).single()
    const { data: a } = await supabase.from('attendance_logs').select('break_total_mins, break_sessions').eq('user_id', user.id).eq('date', date).single()
    const ov = findEntryOverlap((d!.work_entries ?? []) as Parameters<typeof findEntryOverlap>[0])
    console.log(`${date}: ${(d!.work_entries as E[]).length} entries, ${d!.working_hours}h, ${d!.shoot_count} shoot / ${d!.editing_count} edit, attendance breaks ${a!.break_total_mins}m (${(a!.break_sessions as any[]).length} sessions), overlap: ${ov ?? 'none'}`)
  }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
