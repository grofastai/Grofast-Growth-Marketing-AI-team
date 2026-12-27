// Punithrajan (GF010) Dec 14-25, 2026 gap fills, per admin's list. "Kutty Karthi" = KARTHICK BRANDS.
//   Dec 14  Late Login 9:30-10:06 | Lunch 14:18-15:10 | PN edit (Cinematic) 15:10-16:24 | KB shoot Pochampalli dress shop 16:24-18:45 | Early Logoff 18:45-19:00
//   Dec 15  Late Login 9:30-10:04 | Skoda hook 1 11:23-12:54, hook 2 12:54-13:49 | Short Break 13:49-14:00 | Lunch 14:00-15:00 | PN edit (Cinematic) 15:00-16:10
//           KB edit Pochampalli dress shop 16:10-17:23 | Aasife Briyani comedy reels 17:23-18:26 | Early Logoff 18:26-19:00
//   Dec 16  Late Login 9:30-10:06 | existing "Manogar rope light" end 23:47 -> 11:47 (AM/PM slip, next job starts 11:47) | KB Sathiya showroom 11:47-14:00
//           Lunch 14:00-15:00 | KB comedy reels 15:00-16:10 | GROFAST DIGITAL Amma traders 16:10-18:50 | Early Logoff 18:50-19:00
//   Dec 17  Chandra laughing reels 17:30-18:24 | PN edit (Cinematic) 18:24-18:50 | Early Logoff 18:50-19:00
//   Dec 19  Late Login 9:30-10:03 | KB Noble world record 12:00-13:38 | Lunch 13:38-14:40 | KB New Year's celebration 14:40-16:25 | KB TTF, Jason 16:25-17:30 | KB Daksha reels 17:30-19:10
//   Dec 24  Late Login 9:30-10:17 | KB shoot APJ Abdul Kalam Institute 11:40-13:50 | Lunch 13:50-14:50 | KB shoot Kruppa restaurant 14:50-17:00 | KB edit Kruppa restaurant 17:00-18:45 | Early Logoff 18:45-19:00
//   Dec 25  Late Login 9:30-10:06 | KB Varshika Jewellery 11:37-14:10 | Lunch 14:10-15:06 | KB DJ Mano 15:06-17:50 | KB Saravana silk 17:50-19:10
// Rows are saved to scripts/backup-punith-dec14-25-fill.json (daily_updates + attendance_logs) before writing. Idempotent.
// Break entries are mirrored into attendance_logs.break_sessions / break_total_mins exactly like the app's own save does.
// Run: npx tsx scripts/fix-punith-dec14-25-fill.ts          (dry run, writes nothing)
//      npx tsx scripts/fix-punith-dec14-25-fill.ts --apply  (writes)
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'crypto'
import * as fs from 'fs'
import { calcNetWorkHours, findEntryOverlap, breakCapError, breakNightError } from '../lib/utils/work-hours'

const APPLY = process.argv.includes('--apply')
const BACKUP = 'scripts/backup-punith-dec14-25-fill.json'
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

const D14 = '2026-12-14', D15 = '2026-12-15', D16 = '2026-12-16', D17 = '2026-12-17', D19 = '2026-12-19', D24 = '2026-12-24', D25 = '2026-12-25'
const ADD: Record<string, E[]> = {
  [D14]: [
    brk('Late Login', '09:30', '10:06'),
    brk('Lunch Break', '14:18', '15:10'),
    edit(D14, 'Cinematic', 'PN CONSTRUCTION', '15:10', '16:24', 'CINEMATIC'),
    shoot('Pochampalli dress shop', KB, '16:24', '18:45', 'Pochampalli'),
    brk('Early Logoff', '18:45', '19:00'),
  ],
  [D15]: [
    brk('Late Login', '09:30', '10:04'),
    edit(D15, 'Hook 1', 'SKODA S7 CARS', '11:23', '12:54'),
    edit(D15, 'Hook 2', 'SKODA S7 CARS', '12:54', '13:49'),
    brk('Short Break', '13:49', '14:00'),
    brk('Lunch Break', '14:00', '15:00'),
    edit(D15, 'Cinematic', 'PN CONSTRUCTION', '15:00', '16:10', 'CINEMATIC'),
    edit(D15, 'Pochampalli dress shop', KB, '16:10', '17:23'),
    edit(D15, 'Comedy reels', 'AASIFE BRIYANI', '17:23', '18:26'),
    brk('Early Logoff', '18:26', '19:00'),
  ],
  [D16]: [
    brk('Late Login', '09:30', '10:06'),
    edit(D16, 'Sathiya showroom', KB, '11:47', '14:00'),
    brk('Lunch Break', '14:00', '15:00'),
    edit(D16, 'Comedy reels', KB, '15:00', '16:10'),
    edit(D16, 'Amma traders', 'GROFAST DIGITAL', '16:10', '18:50', 'ADVERTISEMENT'),
    brk('Early Logoff', '18:50', '19:00'),
  ],
  [D17]: [
    edit(D17, 'Laughing reels', 'CHANDRA JEWELLERY', '17:30', '18:24'),
    edit(D17, 'Cinematic', 'PN CONSTRUCTION', '18:24', '18:50', 'CINEMATIC'),
    brk('Early Logoff', '18:50', '19:00'),
  ],
  [D19]: [
    brk('Late Login', '09:30', '10:03'),
    edit(D19, 'Noble world record', KB, '12:00', '13:38'),
    brk('Lunch Break', '13:38', '14:40'),
    edit(D19, "New Year's celebration", KB, '14:40', '16:25'),
    edit(D19, 'TTF, Jason', KB, '16:25', '17:30'),
    edit(D19, 'Daksha reels', KB, '17:30', '19:10'),
  ],
  [D24]: [
    brk('Late Login', '09:30', '10:17'),
    shoot('APJ Abdul Kalam Institute', KB, '11:40', '13:50'),
    brk('Lunch Break', '13:50', '14:50'),
    shoot('Kruppa restaurant', KB, '14:50', '17:00'),
    edit(D24, 'Kruppa restaurant', KB, '17:00', '18:45'),
    brk('Early Logoff', '18:45', '19:00'),
  ],
  [D25]: [
    brk('Late Login', '09:30', '10:06'),
    edit(D25, 'Varshika Jewellery', KB, '11:37', '14:10'),
    brk('Lunch Break', '14:10', '15:06'),
    edit(D25, 'DJ Mano', KB, '15:06', '17:50'),
    edit(D25, 'Saravana silk', KB, '17:50', '19:10'),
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
  const plan: Array<{ date: string; row: any; att: any; entries: E[]; added: number; trimmed: boolean }> = []
  for (const [date, adds] of Object.entries(ADD)) {
    const { data: row, error } = await supabase.from('daily_updates').select('*').eq('user_id', user.id).eq('date', date).maybeSingle()
    if (error) throw new Error(`${date}: ${error.message}`)
    if (!row) throw new Error(`${date}: no daily_update row — this script only fills existing rows`)
    const { data: att, error: aErr } = await supabase.from('attendance_logs').select('*').eq('user_id', user.id).eq('date', date).maybeSingle()
    if (aErr) throw new Error(`${date} attendance: ${aErr.message}`)
    let entries: E[] = [...((row.work_entries ?? []) as E[])]

    // Dec 16: "Manogar rope light" 10:06 -> 23:47 is an AM/PM slip; the next job starts 11:47.
    let trimmed = false
    if (date === D16) {
      const i = entries.findIndex(e => e.task_type === 'edit' && String(e.title).trim() === 'Manogar rope light' && e.start_time === '10:06' && e.end_time === '23:47')
      if (i >= 0) { entries[i] = { ...entries[i], end_time: '11:47', duration_hours: hrs('10:06', '11:47') }; trimmed = true }
    }

    let added = 0
    for (const a of adds) if (!entries.some(e => same(e, a))) { entries.push(a); added++ }

    const overlap = findEntryOverlap(entries as Parameters<typeof findEntryOverlap>[0])
    if (overlap) throw new Error(`${date}: ${overlap}`)
    for (const e of entries.filter(x => x.task_type === 'break' && !x._is_leave)) {
      const cap = breakCapError(e.title, e.duration_hours); if (cap) throw new Error(`${date}: ${cap}`)
      const night = breakNightError(e.title, e.start_time, e.end_time); if (night) throw new Error(`${date}: ${night}`)
    }
    plan.push({ date, row, att, entries, added, trimmed })
  }

  // ── report ───────────────────────────────────────────────────────────────────────────
  for (const p of plan) {
    const wh = calcNetWorkHours(p.entries as Parameters<typeof calcNetWorkHours>[0], layout)
    const shoots = p.entries.filter(e => e.task_type === 'shoot').length
    const edits = p.entries.filter(e => e.task_type === 'edit' && !e.is_rework).length
    console.log(`${p.date}: +${p.added} entries${p.trimmed ? ' (Manogar rope light trimmed 10:06-23:47 -> 10:06-11:47)' : ''}  working_hours ${p.row.working_hours} -> ${wh}  shoots ${p.row.shoot_count} -> ${shoots}  edits ${p.row.editing_count} -> ${edits}`)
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
