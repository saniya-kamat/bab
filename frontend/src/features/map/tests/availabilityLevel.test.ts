import { describe, expect, it } from 'vitest'
import { availabilityLevel } from '../lib/availabilityLevel'

describe('availabilityLevel', () => {
  it('is red when nothing is free', () => {
    expect(availabilityLevel(0, 10)).toBe('none')
    expect(availabilityLevel(0)).toBe('none')
  })
  it('is yellow when under 30% of rooms are free', () => {
    expect(availabilityLevel(2, 10)).toBe('limited')
  })
  it('is green from 30% up (boundary)', () => {
    expect(availabilityLevel(3, 10)).toBe('good')
    expect(availabilityLevel(5, 5)).toBe('good')
  })
  it('falls back to counts when the total is unknown', () => {
    expect(availabilityLevel(1)).toBe('limited')
    expect(availabilityLevel(2)).toBe('limited')
    expect(availabilityLevel(3)).toBe('good')
  })
})
