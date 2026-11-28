import { describe, expect, it } from 'vitest'
import { mapping } from '../../../tests/classifier/builders.js'
import { isPunctuationOnly } from './veiled-skips.js'

describe('isPunctuationOnly (hauntings.md section 10, rule 2b)', () => {
  const row = (extra: { visibleTextTruncated?: true }) => ({ ...mapping(5, 'div', {}), visibleText: '{'.repeat(1000), ...extra })

  it('1000 braces are punctuation only', () => {
    expect(isPunctuationOnly(row({}))).toBe(true)
  })
  it('the same text cut at 1000 characters is not decided: the full text is unknown', () => {
    expect(isPunctuationOnly(row({ visibleTextTruncated: true }))).toBe(false)
  })
})
