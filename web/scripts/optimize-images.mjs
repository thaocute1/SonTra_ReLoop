import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '..')
const PUBLIC_DIR = path.join(WEB_ROOT, 'public')
const MANIFEST_PATH = path.join(WEB_ROOT, 'src', 'data', 'imageManifest.json')

const TARGET_IMAGES = [
  '/images/landing/hero-sontra.png',
  '/images/landing/card-green-points.png',
  '/images/landing/card-use-modes.png',
  '/images/trails/dinh-ban-co.jpg',
  '/images/trails/bai-bac.jpg',
  '/images/trails/mui-nghe.jpg',
]

async function optimizeImage(publicUrl) {
  const relPath = publicUrl.replace(/^\//, '')
  const inputPath = path.join(PUBLIC_DIR, relPath)
  const parsed = path.parse(inputPath)
  const urlParsed = path.posix.parse(publicUrl)

  const webpPath = path.join(parsed.dir, `${parsed.name}.webp`)
  const avifPath = path.join(parsed.dir, `${parsed.name}.avif`)
  const webpUrl = `${urlParsed.dir}/${urlParsed.name}.webp`
  const avifUrl = `${urlParsed.dir}/${urlParsed.name}.avif`

  const image = sharp(inputPath)
  const metadata = await image.metadata()
  const origStat = await fs.stat(inputPath)

  await sharp(inputPath).webp({ quality: 80 }).toFile(webpPath)
  await sharp(inputPath).avif({ quality: 55 }).toFile(avifPath)

  const webpStat = await fs.stat(webpPath)
  const avifStat = await fs.stat(avifPath)

  console.log(
    `${publicUrl} (${metadata.width}x${metadata.height}): ` +
      `orig ${(origStat.size / 1024).toFixed(1)}KB -> ` +
      `webp ${(webpStat.size / 1024).toFixed(1)}KB, ` +
      `avif ${(avifStat.size / 1024).toFixed(1)}KB`
  )

  return {
    width: metadata.width,
    height: metadata.height,
    webp: webpUrl,
    avif: avifUrl,
  }
}

async function main() {
  const manifest = {}
  for (const publicUrl of TARGET_IMAGES) {
    manifest[publicUrl] = await optimizeImage(publicUrl)
  }

  await fs.mkdir(path.dirname(MANIFEST_PATH), { recursive: true })
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  console.log(`Wrote image manifest to ${MANIFEST_PATH}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
