import type { HauntingSeverity, HauntingType } from '@the-unseen/core'

export const SEVERITIES: readonly HauntingSeverity[] = ['Wraith', 'Restless', 'Banished']

/** Lower is more severe. */
export const SEVERITY_RANK: Readonly<Record<HauntingSeverity, number>> = { Wraith: 0, Restless: 1, Banished: 2 }

/** Precedence order from hauntings.md; the two page-level types come last. */
export const TYPE_RANK: Readonly<Record<HauntingType, number>> = {
  CursedLoop: 0,
  NamelessSpirit: 1,
  WhisperingField: 2,
  LostSoul: 3,
  HollowPortrait: 4,
  TheVeiled: 5,
  InvisibleWanderer: 6,
  TheFog: 7,
  ShatteredOrder: 8,
  SilentTongue: 9,
}

export const DISPLAY_NAME: Readonly<Record<HauntingType, string>> = {
  NamelessSpirit: 'Nameless Spirit',
  HollowPortrait: 'Hollow Portrait',
  TheFog: 'The Fog',
  LostSoul: 'Lost Soul',
  CursedLoop: 'Cursed Loop',
  InvisibleWanderer: 'Invisible Wanderer',
  WhisperingField: 'Whispering Field',
  SilentTongue: 'Silent Tongue',
  ShatteredOrder: 'Shattered Order',
  TheVeiled: 'The Veiled',
}

/** Exact, case-sensitive names; anything else is undefined. */
export function parseSeverity(text: string): HauntingSeverity | undefined {
  return SEVERITIES.find((s) => s === text)
}

/** True when `severity` is at or above (as severe as or more severe than) `minimum`. */
export function atOrAbove(severity: HauntingSeverity, minimum: HauntingSeverity): boolean {
  return SEVERITY_RANK[severity] <= SEVERITY_RANK[minimum]
}
