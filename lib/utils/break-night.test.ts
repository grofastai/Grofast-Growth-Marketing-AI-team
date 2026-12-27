import { describe, expect, it } from 'vitest'
import { breakNightError } from './work-hours'

describe('breakNightError — no breaks between 8:00 PM and 6:00 AM', () => {
  it('blocks a break in the small hours of a night shift', () => {
    expect(breakNightError('Lunch Break', '02:00', '03:00')).toMatch(/no breaks between 8:00 PM and 6:00 AM/)
    expect(breakNightError('Short Break', '02:00', '02:30')).not.toBeNull()
  })

  it('blocks a break in the evening part of the window', () => {
    expect(breakNightError('Short Break', '21:00', '21:30')).not.toBeNull()
    expect(breakNightError('Team Outing', '23:00', '23:59')).not.toBeNull()
  })

  it('blocks a break that only partly touches the window', () => {
    expect(breakNightError('Lunch Break', '19:30', '20:30')).not.toBeNull()
    expect(breakNightError('Short Break', '05:45', '06:15')).not.toBeNull()
  })

  it('blocks a break that crosses midnight', () => {
    expect(breakNightError('Short Break', '23:30', '00:30')).not.toBeNull()
  })

  it('allows normal daytime breaks', () => {
    expect(breakNightError('Lunch Break', '13:00', '14:00')).toBeNull()
    expect(breakNightError('Short Break', '16:30', '17:00')).toBeNull()
    expect(breakNightError('Early Logoff', '18:00', '19:00')).toBeNull()
    expect(breakNightError('Late Login', '09:30', '10:30')).toBeNull()
  })

  it('treats the window edges as free: ends at 20:00 / starts at 06:00', () => {
    expect(breakNightError('Early Logoff', '19:00', '20:00')).toBeNull()
    expect(breakNightError('Late Login', '06:00', '06:30')).toBeNull()
  })

  it('judges a single instant (no end time) by its clock time', () => {
    expect(breakNightError('Break', '22:15', null)).not.toBeNull()
    expect(breakNightError('Break', '03:00', undefined)).not.toBeNull()
    expect(breakNightError('Break', '12:00', null)).toBeNull()
    expect(breakNightError('Break', null, '22:15')).not.toBeNull()
  })

  it('ignores entries with no usable times', () => {
    expect(breakNightError('Lunch Break', null, null)).toBeNull()
    expect(breakNightError('Lunch Break', undefined, undefined)).toBeNull()
    expect(breakNightError('Lunch Break', '', '')).toBeNull()
    expect(breakNightError('Lunch Break', 'abc', 'xyz')).toBeNull()
  })

  it('names the break and the times in the message, falling back to "Break"', () => {
    expect(breakNightError('Lunch Break', '02:00', '02:30')).toContain('Lunch Break (2:00 AM–2:30 AM)')
    expect(breakNightError('', '21:00', '21:30')).toContain('Break (9:00 PM–9:30 PM)')
  })
})
