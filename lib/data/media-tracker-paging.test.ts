import { describe, expect, it, vi } from 'vitest'
import { fetchAllRows } from './media-tracker'

// Fake table: serves rows[from..to] exactly like PostgREST, which never returns more than 1,000 per request.
function table(total: number) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: i }))
  const page = vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }))
  return { rows, page }
}

describe('fetchAllRows — Supabase caps one request at 1,000 rows', () => {
  it('returns every row of a table bigger than 1,000 (the content_item_posts case: 1,039)', async () => {
    const { page } = table(1039)
    const res = await fetchAllRows(page)
    expect(res.error).toBeNull()
    expect(res.data).toHaveLength(1039)
    expect(page).toHaveBeenCalledTimes(2)
  })

  it('reads several pages and keeps order, with no duplicates or gaps', async () => {
    const { page } = table(2500)
    const res = await fetchAllRows(page)
    expect((res.data as { id: number }[]).map(r => r.id)).toEqual(Array.from({ length: 2500 }, (_, i) => i))
    expect(page.mock.calls.map(c => [c[0], c[1]])).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it('a table with exactly 1,000 rows needs one extra (empty) request to know it is finished', async () => {
    const { page } = table(1000)
    const res = await fetchAllRows(page)
    expect(res.data).toHaveLength(1000)
    expect(page).toHaveBeenCalledTimes(2)
  })

  it('a small table is a single request, same cost as before', async () => {
    const { page } = table(37)
    const res = await fetchAllRows(page)
    expect(res.data).toHaveLength(37)
    expect(page).toHaveBeenCalledTimes(1)
  })

  it('an empty table gives an empty list, not null', async () => {
    const res = await fetchAllRows(async () => ({ data: [], error: null }))
    expect(res.data).toEqual([])
  })

  it('surfaces an error from any page instead of returning half the rows', async () => {
    let call = 0
    const res = await fetchAllRows(async (from, to) => {
      call++
      if (call === 2) return { data: null, error: { message: 'boom' } }
      return { data: Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i })), error: null }
    })
    expect(res.data).toBeNull()
    expect(res.error?.message).toBe('boom')
  })
})
