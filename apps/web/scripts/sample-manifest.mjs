// Argument and manifest logic for build-samples.mjs, kept free of browser code so it can be unit-tested.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** `29 November 2026`, from the local calendar date of `date`. */
export function formatRecordedDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/** The name of an external sample: `kiro.dev (recorded 29 November 2026)`. */
export function externalSampleName(site, date) {
  return `${site} (recorded ${formatRecordedDate(date)})`
}

/**
 * Reads `--only <id>` (or `--only=<id>`) from the arguments after `node script.mjs`.
 * Returns the id, or undefined when the flag is absent. Throws when the value is missing,
 * or is not one of `knownIds`; the message names the known ids.
 *
 * @param {readonly string[]} args
 * @param {readonly string[]} knownIds
 * @returns {string | undefined}
 */
export function parseOnlyArg(args, knownIds) {
  let value
  let found = false
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--only') {
      found = true
      value = args[index + 1]
      break
    }
    if (arg.startsWith('--only=')) {
      found = true
      value = arg.slice('--only='.length)
      break
    }
  }
  if (!found) return undefined
  const known = `Known ids: ${knownIds.join(', ')}`
  if (value === undefined || value === '' || value.startsWith('--')) {
    throw new Error(`--only needs a sample id. ${known}`)
  }
  if (!knownIds.includes(value)) {
    throw new Error(`Unknown sample id ${JSON.stringify(value)}. ${known}`)
  }
  return value
}

/**
 * The manifest with `entry` merged in: an entry with the same id is replaced in place,
 * otherwise `entry` is appended. Every other entry is returned as it was.
 */
export function mergeManifestEntry(manifest, entry) {
  const position = manifest.findIndex((existing) => existing.id === entry.id)
  if (position === -1) return [...manifest, entry]
  return manifest.map((existing, index) => (index === position ? entry : existing))
}

async function readManifest(file) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return []
    throw error
  }
  const parsed = JSON.parse(text)
  if (!Array.isArray(parsed)) throw new Error(`${file} is not a list of samples`)
  return parsed
}

/** Merges `entry` into `<samplesDir>/index.json` and writes it back. Returns the new manifest. */
export async function mergeIntoIndexFile(samplesDir, entry) {
  await mkdir(samplesDir, { recursive: true })
  const file = path.join(samplesDir, 'index.json')
  const merged = mergeManifestEntry(await readManifest(file), entry)
  await writeFile(file, JSON.stringify(merged, null, 2))
  return merged
}
