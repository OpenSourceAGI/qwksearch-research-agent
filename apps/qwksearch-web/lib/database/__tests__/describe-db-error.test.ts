import { describe, it, expect } from 'vitest'
import { describeDbError } from '../describe-db-error'

describe('describeDbError', () => {
  it('puts the D1 error ahead of the Drizzle wrapper and drops the params line', () => {
    const d1 = new Error('D1_ERROR: no such table: api_rate_limit_counters: SQLITE_ERROR')
    const drizzle = new Error(
      'Failed query: insert into "api_rate_limit_counters" ("bucket") values (?)\nparams: 203.0.113.7|default',
      { cause: d1 },
    )
    expect(describeDbError(drizzle)).toBe(
      'D1_ERROR: no such table: api_rate_limit_counters: SQLITE_ERROR <- Failed query: insert into "api_rate_limit_counters" ("bucket") values (?)',
    )
  })

  it('handles a bare error, a non-Error, and a self-referencing cause', () => {
    expect(describeDbError(new Error('D1_ERROR: database is locked'))).toBe('D1_ERROR: database is locked')
    expect(describeDbError('boom')).toBe('boom')
    expect(describeDbError({ message: 'plain object' })).toBe('plain object')
    expect(describeDbError(undefined)).toBe('unknown error')

    const loop = new Error('loop')
    ;(loop as { cause?: unknown }).cause = loop
    expect(describeDbError(loop)).toBe('loop')
  })
})
