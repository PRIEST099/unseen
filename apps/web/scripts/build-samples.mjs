// Generates the pre-audited samples into apps/web/samples/: the Cursed Shop pages (audited on a local
// server) and the external samples (audited like any user's URL, with the SSRF guard on).
// Run after `npm run build -w @the-unseen/core`: npm run build-samples -w @the-unseen/web
// On Windows set UNSEEN_CHROMIUM_CHANNEL=chromium.
//   --refresh-text  re-runs classify() and buildSpeechTrack() on each stored sample's raw evidence and rewrites
//                `result` and `speechTrack` only. It opens no browser and never touches `raw`, the PNG, the thumbnail or
//                index.json. A file is left alone when score, countsByType or detectedCountsByType would change.
//   --only <id>  records just that sample and merges its entry into samples/index.json; every other
//                entry and file stays as it was. An unknown id is an error that lists the known ids.
// A shop sample records the relative `/cursed-shop/<page>` path this app serves, or PUBLIC_BASE_URL +
// that path when it is set. An external sample records the real URL it audited.
// UNSEEN_SAMPLES_OUT writes to another directory instead (for comparing a rebuild).
import { createServer } from 'node:http'
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { auditAndClassify, buildSpeechTrack, classify, getPool } from '@the-unseen/core'
import { sampleDisplayUrl } from './sample-url.mjs'
import { externalSampleName, mergeIntoIndexFile, parseOnlyArg } from './sample-manifest.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const shopRoot = path.resolve(here, '../../cursed-shop')
const samplesDir = process.env.UNSEEN_SAMPLES_OUT
  ? path.resolve(process.env.UNSEEN_SAMPLES_OUT)
  : path.resolve(here, '../samples')
const publicBaseUrl = process.env.PUBLIC_BASE_URL

const SAMPLES = [
  { id: 'cursed-shop-index', page: 'index.html', name: 'Cursed Shop \u2014 Home' },
  { id: 'cursed-shop-product', page: 'product.html', name: 'Cursed Shop \u2014 Product' },
  { id: 'cursed-shop-checkout', page: 'checkout.html', name: 'Cursed Shop \u2014 Checkout' },
]

// Sites we do not control. Each is a dated snapshot, re-recorded only on purpose (see DEPLOY.md).
const EXTERNAL_SAMPLES = [{ id: 'kiro-dev', url: 'https://kiro.dev/', site: 'kiro.dev' }]

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}

// Minimal static server for apps/cursed-shop (the shop is static and has no Vite dependency).
function startShopServer() {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
      const filePath = path.resolve(shopRoot, relative)
      if (filePath !== shopRoot && !filePath.startsWith(shopRoot + path.sep)) {
        res.writeHead(403).end('Forbidden')
        return
      }
      const body = await readFile(filePath)
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end('Not found')
    }
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (address === null || typeof address === 'string') {
        reject(new Error('Could not determine the shop server port'))
        return
      }
      resolve({
        port: address.port,
        close: () => new Promise((done) => server.close(() => done())),
      })
    })
  })
}

// A shop page is audited on the throwaway local server, which is why it needs allowPrivate.
async function auditShopSample({ id, page, name }, port) {
  const displayUrl = sampleDisplayUrl(page, publicBaseUrl)
  const classified = await auditAndClassify(`http://localhost:${port}/${page}`, { allowPrivate: true })
  return { id, name, displayUrl, classified }
}

// An external sample goes through the same path as a user's URL: no allowPrivate, so the SSRF guard applies.
async function auditExternalSample({ id, url, site }) {
  const classified = await auditAndClassify(url)
  return { id, name: externalSampleName(site, new Date()), displayUrl: url, classified }
}

// Audits only: nothing is written until every selected sample has been audited.
async function auditSample(id, run) {
  try {
    const audited = await run()
    audited.classified.raw.auditedUrl = audited.displayUrl
    return { ...audited, speechTrack: buildSpeechTrack(audited.classified.raw) }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Auditing sample ${id} failed: ${reason}. No sample file was changed.`, { cause: error })
  }
}

async function writeSample({ id, name, displayUrl, classified, speechTrack }) {

  const pngBuffer = Buffer.from(classified.raw.screenshotPng, 'base64')
  await writeFile(path.join(samplesDir, `${id}.png`), pngBuffer)

  const thumbnail = await sharp(pngBuffer)
    .resize({ width: 400 })
    .jpeg({ quality: 85 })
    .toBuffer()
  await writeFile(path.join(samplesDir, `${id}-thumb.jpg`), thumbnail)

  classified.raw.screenshotPng = ''
  await writeFile(
    path.join(samplesDir, `${id}.json`),
    JSON.stringify({ id, name, url: displayUrl, result: classified, speechTrack }, null, 2),
  )

  return {
    id,
    name,
    url: displayUrl,
    score: classified.score,
    countsByType: classified.countsByType,
    thumbnailUrl: `/api/samples/${id}/thumbnail.jpg`,
  }
}

function logEntry(entry) {
  console.log(`${entry.id}: score ${entry.score}`)
  console.log(`  counts: ${JSON.stringify(entry.countsByType)}`)
}

async function auditAll(shopSamples, externalSamples) {
  const audited = []
  if (shopSamples.length > 0) {
    const shop = await startShopServer()
    try {
      for (const sample of shopSamples) audited.push(await auditSample(sample.id, () => auditShopSample(sample, shop.port)))
    } finally {
      await shop.close()
    }
  }
  for (const sample of externalSamples) audited.push(await auditSample(sample.id, () => auditExternalSample(sample)))
  return audited
}

// Re-derives the text parts of a stored sample (explanations, fixes, speech) from its recorded raw evidence.
async function refreshText() {
  const files = (await readdir(samplesDir)).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()
  let refused = 0
  for (const file of files) {
    const filePath = path.join(samplesDir, file)
    const sample = JSON.parse(await readFile(filePath, 'utf8'))
    const fresh = { ...classify(sample.result.raw), raw: sample.result.raw }
    const changed = ['score', 'countsByType', 'detectedCountsByType'].filter((key) => !isDeepStrictEqual(fresh[key], sample.result[key]))
    if (changed.length > 0) {
      refused += 1
      console.log(`${file}: REFUSED, ${changed.join(', ')} would change`)
      continue
    }
    const speechTrack = buildSpeechTrack(sample.result.raw)
    console.log(`${file}: speech track ${sample.speechTrack.length} -> ${speechTrack.length} lines`)
    await writeFile(filePath, JSON.stringify({ ...sample, result: fresh, speechTrack }, null, 2))
  }
  if (refused > 0) process.exitCode = 1
}

if (process.argv.includes('--refresh-text')) {
  await refreshText()
  process.exit(process.exitCode ?? 0)
}

const knownIds = [...SAMPLES, ...EXTERNAL_SAMPLES].map((sample) => sample.id)
const only = parseOnlyArg(process.argv.slice(2), knownIds)
const shopSamples = SAMPLES.filter((sample) => only === undefined || sample.id === only)
const externalSamples = EXTERNAL_SAMPLES.filter((sample) => only === undefined || sample.id === only)

try {
  // Every audit first; the first failure ends the run before any file is touched.
  const audited = await auditAll(shopSamples, externalSamples)
  await mkdir(samplesDir, { recursive: true })
  const entries = []
  for (const sample of audited) entries.push(await writeSample(sample))
  entries.forEach(logEntry)
  if (only === undefined) {
    await writeFile(path.join(samplesDir, 'index.json'), JSON.stringify(entries, null, 2))
    console.log(`Wrote ${entries.length} samples to ${samplesDir}`)
  } else {
    const merged = await mergeIntoIndexFile(samplesDir, entries[0])
    console.log(`Merged ${only} into ${samplesDir} (${merged.length} samples listed)`)
  }
} finally {
  await getPool().close()
}

