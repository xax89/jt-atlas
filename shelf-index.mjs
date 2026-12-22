import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises'
// The global atlas needs searchable abstracts and figure labels. Keep the detailed text
// and chart values in versioned chapter files that can be downloaded separately.
const coords = JSON.parse(await readFile('src/locations.json', 'utf8'))
function indexFigure({ ref, title, period, kind, unit, data }) {
  const values = ['bar', 'pie'].includes(kind)
    ? data?.filter(([p, n]) => coords[p]?.[2] && typeof n === 'number')
    : []
  const observations =
    kind === 'line' && data?.every((row) => /^\d{4}$/.test(row[0]))
      ? data.map((row) => row[0]).join('、') + ' 年'
      : undefined
  return {
    ref,
    title,
    period,
    kind,
    unit,
    observations,
    ...(values?.length > 1 && new Set(values.map((x) => x[0])).size === values.length
      ? { values: Object.fromEntries(values) }
      : {}),
  }
}
const volumes = [],
  files = new Set(),
  folder = 'public/chapters'
await mkdir(folder, { recursive: true })
for (const name of (await readdir('books')).filter((n) => /^[a-j]\.json$/.test(n)).sort()) {
  const code = name[0]
  const file = 'books/' + code + '.json'
  const { entries, ...meta } = JSON.parse(await readFile(file, 'utf8'))
  const chapters = [...new Set(entries.map((e) => e.chapter))]
  const packs = []
  for (const [i, chapter] of chapters.entries()) {
    const key = code + '-' + String(i + 1).padStart(3, '0')
    const body = JSON.stringify(
      entries
        .filter((e) => e.chapter === chapter)
        .map(({ id, detail, view, caution, verification, guide, figures }) => ({ id, detail, view, caution, verification, guide, figures })),
    )
    const path = key + '-' + createHash('sha256').update(body).digest('hex').slice(0, 12) + '.json'
    await writeFile(folder + '/' + path, body)
    files.add(path)
    packs.push({ key, path, chapter, bytes: Buffer.byteLength(body) })
  }
  volumes.push({
    code,
    ...meta,
    packs,
    entries: entries.map(({ detail, view, caution, verification, guide, figures, ...entry }) => ({
      ...entry,
      figures: figures.map(indexFigure),
    })),
  })
}
for (const f of await readdir(folder))
  if (/^[a-j]-\d{3}-[a-f0-9]{12}\.json$/.test(f) && !files.has(f)) await unlink(folder + '/' + f)
await writeFile('src/catalog.generated.json', JSON.stringify(volumes))
console.log(
  'Atlas',
  volumes.map((b) => b.title + ' ' + b.entries.length),
  files.size,
  'chapters',
)
