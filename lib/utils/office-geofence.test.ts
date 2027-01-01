import { describe, it, expect } from 'vitest'
import { withinOffice, MAX_ACCURACY_ALLOWANCE } from './office-geofence'

describe('withinOffice', () => {
  it('passes a precise reading inside the radius', () => {
    expect(withinOffice(120, 10, 300)).toBe(true)
  })
  it('fails a precise reading outside the radius', () => {
    expect(withinOffice(1065, 20, 300)).toBe(false)
  })
  it('passes a vague laptop reading whose accuracy circle reaches the office', () => {
    expect(withinOffice(1065, 900, 300)).toBe(true)
  })
  it('caps the allowance so a city-level guess cannot pass from far away', () => {
    expect(withinOffice(300 + MAX_ACCURACY_ALLOWANCE + 1, 20000, 300)).toBe(false)
  })
  it('treats missing/negative accuracy as zero', () => {
    expect(withinOffice(301, null, 300)).toBe(false)
    expect(withinOffice(301, -50, 300)).toBe(false)
  })
})
