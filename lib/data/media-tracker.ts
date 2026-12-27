import { createClient } from '@supabase/supabase-js'
import type { ContentItem, Ad, Shoot, ClientTarget } from '@/components/media-tracker/media-tracker-client'

function adminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Supabase/PostgREST returns at most 1,000 rows per request and truncates the rest WITHOUT an
// error. content_item_posts passed 1,000 rows on 2026-12-26, which silently dropped the oldest
// posts, left "posted" items with no post records, and crashed the whole page (the Posted log
// sorts by each item's latest post date). Every table that grows with usage is therefore read in
// pages. Each query must have a unique sort (ties broken by id) or pages could overlap or skip.
const PAGE_SIZE = 1000
export async function fetchAllRows(
  page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
): Promise<{ data: unknown[] | null; error: { message: string } | null }> {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) return { data: null, error }
    rows.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null }
  }
}

// Shared by both /admin/media-tracker and /member/media-tracker — the data
// is company-wide (everyone sees what everyone else logged), so there is no
// role-specific filtering to do here.
export async function getMediaTrackerData(companyId: string): Promise<{
  items: ContentItem[]; ads: Ad[]; shoots: Shoot[]; members: { id: string; name: string }[]
  voiceoverFreelancers: { id: string; name: string }[]
  scriptingMembers: { id: string; name: string }[]
  editingMembers: { id: string; name: string }[]
  shootingMembers: { id: string; name: string }[]
  voiceoverMembers: { id: string; name: string }[]
  clientTargets: ClientTarget[]
}> {
  const admin = adminSupabase()

  const [itemsRes, postsRes, usersRes, adsRes, revisionsRes, performanceRes, shootsRes, shootTitlesRes, correctionsRes, freelancersRes, targetsRes] = await Promise.all([
    fetchAllRows((from, to) => admin.from('content_items').select('*').eq('company_id', companyId).order('created_at', { ascending: false }).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('content_item_posts').select('*').eq('company_id', companyId).order('posted_date', { ascending: false }).order('id').range(from, to)),
    // Freelancers have their own separate work-logging flow (app/admin/freelancers) — they
    // shouldn't show up as a pickable "who shot/edited/posted this" crew member here.
    // Admin accounts aren't real working staff either, so they're excluded too — only
    // MEMBER (full-time + part-time) shows up as a pickable person anywhere in the tracker.
    // Posted By/Ad Run By deliberately stay unfiltered — every full-time member is eligible.
    admin.from('users').select('id, name, media_tracker_roles').eq('company_id', companyId).eq('role', 'MEMBER'),
    fetchAllRows((from, to) => admin.from('ads_tracker').select('*').eq('company_id', companyId).order('created_at', { ascending: false }).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('ad_revisions').select('*').eq('company_id', companyId).order('revision_date', { ascending: false }).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('ad_performance_entries').select('*').eq('company_id', companyId).order('entry_date', { ascending: false }).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('shoots').select('id, title, client, start_time, end_time, notes, status, shoot_type, source_content_item_id, going_by, tags, drive_link, created_at').eq('company_id', companyId).order('start_time', { ascending: false }).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('shoot_titles').select('id, shoot_id, title, content_item_id').eq('company_id', companyId).order('id').range(from, to)),
    fetchAllRows((from, to) => admin.from('content_corrections').select('*').eq('company_id', companyId).order('correction_date', { ascending: false }).order('id').range(from, to)),
    admin.from('freelancers').select('id, name, team, status').eq('company_id', companyId),
    admin.from('content_client_targets').select('client_name, kind, content_type, month, target').eq('company_id', companyId),
  ])

  type ItemRow = {
    id: string; client_name: string; title: string; content_type: 'video' | 'poster'
    status: 'scripting' | 'voiceover' | 'design' | 'ready_to_edit' | 'on_review' | 'branding_ready' | 'ads_ready' | 'posted' | 'cancelled'
    source: 'shoot' | 'ads_video' | 'poster'
    shot_by: string[] | null; shot_date: string | null; edited_by: string | null; edited_date: string | null
    notes: string | null; created_at: string
    ready_platforms: string[] | null; scheduled_post_date: string | null; scheduled_post_time: string | null
    hook_count: number | null; use_for: string[] | null; priority: string | null
    shoot_type: 'ads_shoot' | 'branding_shoot' | null
    scripted_by: string | null; voiceover_by: string | null; voiceover_date: string | null
    reviewed_by: string | null; reviewed_at: string | null
    posted_branding: boolean; posted_ads: boolean
    cancelled_by: 'client' | 'us' | null
    edited_drive_link: string | null
    script_drive_link: string | null
    is_promotion: boolean
  }
  type PostRow = { id: string; content_item_id: string; platform: 'instagram' | 'youtube' | 'facebook' | 'linkedin' | 'gmb' | 'twitter' | 'ads' | 'meta_ads' | 'google_ads' | 'other'; posted_date: string; posted_by: string | null; post_link: string | null; ad_run_date: string | null; other_platform_label: string | null }
  type UserRow = { id: string; name: string; media_tracker_roles: string[] | null }
  type AdRow = { id: string; client_name: string; ad_name: string; platform: string; launch_date: string | null; hook_count: number; targeting_type: 'broad' | 'interest' | 'lookalike' | 'retargeting' | null; targeting_notes: string | null; status: 'active' | 'paused' | 'testing' | 'stopped'; created_at: string }
  type RevisionRow = { id: string; ad_id: string; revision_date: string; notes: string; hook_count_after: number | null; targeting_type_after: 'broad' | 'interest' | 'lookalike' | 'retargeting' | null }
  type PerformanceRow = { id: string; ad_id: string; entry_date: string; spend: number; impressions: number; reach: number; clicks: number; ctr: number; results: number; note: string | null }
  type ShootRow = {
    id: string; title: string; client: string; start_time: string; end_time: string | null
    notes: string | null; status: 'scheduled' | 'completed' | 'cancelled'
    shoot_type: 'ads_shoot' | 'branding_shoot' | null; source_content_item_id: string | null
    going_by: string[] | null; tags: string[] | null; drive_link: string | null; created_at: string
  }
  type ShootTitleRow = { id: string; shoot_id: string; title: string; content_item_id: string | null }
  type CorrectionRow = { id: string; content_item_id: string; correction_date: string; notes: string; requested_by: string | null; assigned_to: string | null }
  type FreelancerRow = { id: string; name: string; team: string | null; status: string }

  const itemRows = (itemsRes.data ?? []) as ItemRow[]
  const postRows = (postsRes.data ?? []) as PostRow[]
  const userRows = (usersRes.data ?? []) as UserRow[]
  const adRows = (adsRes.data ?? []) as AdRow[]
  const revisionRows = (revisionsRes.data ?? []) as RevisionRow[]
  const performanceRows = (performanceRes.data ?? []) as PerformanceRow[]
  const shootRows = (shootsRes.data ?? []) as ShootRow[]
  const shootTitleRows = (shootTitlesRes.data ?? []) as ShootTitleRow[]
  const correctionRows = (correctionsRes.data ?? []) as CorrectionRow[]
  const freelancerRows = (freelancersRes.data ?? []) as FreelancerRow[]

  const userMap = new Map(userRows.map(u => [u.id, u]))
  const freelancerMap = new Map(freelancerRows.map(f => [f.id, f]))
  // The live voice-over roster for the picker — active RJ Voiceover freelancers only.
  const voiceoverFreelancers = freelancerRows
    .filter(f => f.team === 'Freelance RJ Voiceover' && f.status === 'active')
    .map(f => ({ id: f.id, name: f.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  // Media Tracker's own picker eligibility tags — separate from the Non-Media-only Daily
  // Update Blocks checklist, so tagging someone here can't collide with that system.
  const byRole = (role: string) => userRows
    .filter(u => (u.media_tracker_roles ?? []).includes(role))
    .map(u => ({ id: u.id, name: u.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const scriptingMembers = byRole('scripting')
  const editingMembers = byRole('editing')
  const shootingMembers = byRole('shooting')
  const voiceoverMembers = byRole('voiceover')
  const postsByItem = new Map<string, PostRow[]>()
  for (const p of postRows) {
    if (!postsByItem.has(p.content_item_id)) postsByItem.set(p.content_item_id, [])
    postsByItem.get(p.content_item_id)!.push(p)
  }
  const revisionsByAd = new Map<string, RevisionRow[]>()
  for (const r of revisionRows) {
    if (!revisionsByAd.has(r.ad_id)) revisionsByAd.set(r.ad_id, [])
    revisionsByAd.get(r.ad_id)!.push(r)
  }
  const performanceByAd = new Map<string, PerformanceRow[]>()
  for (const p of performanceRows) {
    if (!performanceByAd.has(p.ad_id)) performanceByAd.set(p.ad_id, [])
    performanceByAd.get(p.ad_id)!.push(p)
  }
  const correctionsByItem = new Map<string, CorrectionRow[]>()
  for (const c of correctionRows) {
    if (!correctionsByItem.has(c.content_item_id)) correctionsByItem.set(c.content_item_id, [])
    correctionsByItem.get(c.content_item_id)!.push(c)
  }
  const titlesByShoot = new Map<string, ShootTitleRow[]>()
  for (const t of shootTitleRows) {
    if (!titlesByShoot.has(t.shoot_id)) titlesByShoot.set(t.shoot_id, [])
    titlesByShoot.get(t.shoot_id)!.push(t)
  }

  const items: ContentItem[] = itemRows.map(row => ({
    id: row.id,
    client_name: row.client_name,
    title: row.title,
    content_type: row.content_type,
    status: row.status,
    source: row.source,
    shot_date: row.shot_date,
    edited_date: row.edited_date,
    notes: row.notes,
    created_at: row.created_at,
    ready_platforms: (row.ready_platforms ?? []) as ContentItem['ready_platforms'],
    scheduled_post_date: row.scheduled_post_date,
    scheduled_post_time: row.scheduled_post_time,
    hook_count: row.hook_count,
    use_for: (row.use_for ?? []) as ContentItem['use_for'],
    priority: row.priority as ContentItem['priority'],
    shoot_type: row.shoot_type,
    voiceover_date: row.voiceover_date,
    reviewed_at: row.reviewed_at,
    posted_branding: row.posted_branding,
    posted_ads: row.posted_ads,
    cancelled_by: row.cancelled_by,
    edited_drive_link: row.edited_drive_link,
    script_drive_link: row.script_drive_link,
    is_promotion: row.is_promotion,
    shotByUsers: (row.shot_by ?? []).map(uid => userMap.get(uid)).filter((u): u is UserRow => !!u),
    editedByUser: row.edited_by ? (userMap.get(row.edited_by) ?? null) : null,
    scriptedByUser: row.scripted_by ? (userMap.get(row.scripted_by) ?? null) : null,
    reviewedByUser: row.reviewed_by ? (userMap.get(row.reviewed_by) ?? null) : null,
    // voiceover_by can now be either a freelancer (the RJ Voiceover roster) or a member
    // (media-layout staff tagged with the Voice Over role) — no FK ties it to one table.
    voiceoverBy: row.voiceover_by
      ? (freelancerMap.get(row.voiceover_by)
          ? { id: row.voiceover_by, name: freelancerMap.get(row.voiceover_by)!.name }
          : userMap.get(row.voiceover_by)
            ? { id: row.voiceover_by, name: userMap.get(row.voiceover_by)!.name }
            : null)
      : null,
    corrections: (correctionsByItem.get(row.id) ?? []).map(c => ({
      id: c.id,
      content_item_id: c.content_item_id,
      correction_date: c.correction_date,
      notes: c.notes,
      requestedByUser: c.requested_by ? (userMap.get(c.requested_by) ?? null) : null,
      assignedToUser: c.assigned_to ? (userMap.get(c.assigned_to) ?? null) : null,
    })),
    posts: (postsByItem.get(row.id) ?? []).map(p => ({
      id: p.id, content_item_id: p.content_item_id, platform: p.platform, posted_date: p.posted_date, post_link: p.post_link,
      ad_run_date: p.ad_run_date,
      other_platform_label: p.other_platform_label,
      postedByUser: p.posted_by ? (userMap.get(p.posted_by) ?? null) : null,
    })),
  }))

  const ads: Ad[] = adRows.map(row => ({
    id: row.id,
    client_name: row.client_name,
    ad_name: row.ad_name,
    platform: row.platform,
    launch_date: row.launch_date,
    hook_count: row.hook_count,
    targeting_type: row.targeting_type,
    targeting_notes: row.targeting_notes,
    status: row.status,
    created_at: row.created_at,
    revisions: revisionsByAd.get(row.id) ?? [],
    performanceEntries: performanceByAd.get(row.id) ?? [],
  }))

  const shoots: Shoot[] = shootRows.map(row => ({
    id: row.id,
    client: row.client,
    legacyTitle: row.title,
    start_time: row.start_time,
    end_time: row.end_time,
    created_at: row.created_at,
    notes: row.notes,
    status: row.status,
    shoot_type: row.shoot_type,
    tags: (row.tags ?? []) as Shoot['tags'],
    source_content_item_id: row.source_content_item_id,
    drive_link: row.drive_link,
    goingByUsers: (row.going_by ?? [])
      .map(uid => userMap.get(uid))
      .filter((u): u is UserRow => !!u),
    titles: (titlesByShoot.get(row.id) ?? []).map(t => ({
      id: t.id, title: t.title, content_item_id: t.content_item_id,
    })),
  }))

  const members = userRows.map(u => ({ id: u.id, name: u.name })).sort((a, b) => a.name.localeCompare(b.name))

  const clientTargets = (targetsRes.data ?? []) as ClientTarget[]

  return { items, ads, shoots, members, voiceoverFreelancers, scriptingMembers, editingMembers, shootingMembers, voiceoverMembers, clientTargets }
}
