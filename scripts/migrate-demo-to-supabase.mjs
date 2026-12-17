import { PGlite } from '@electric-sql/pglite'
import { NodeFS } from '@electric-sql/pglite/nodefs'
import * as fs from 'node:fs'
import * as fsp from 'node:fs/promises'
import path from 'node:path'
import { Pool } from 'pg'
import { createHash } from 'node:crypto'

const DRY_RUN = process.env.DRY_RUN !== 'false'
const DIAGNOSTIC_ONLY = process.env.MIGRATION_DIAGNOSTIC_ONLY === 'true'
const LOCAL_DB_DIR = path.resolve('.data/db/pglite')
const BLOB_BASE_DIR = path.resolve('.data/blob')
const TEMP_DB_DIR = path.resolve(process.env.TEMP || '/tmp', 'mobileplus-data-migration-pglite')

const REQUIRED_ENV = [
  'PGHOST', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD',
  'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_STORAGE_BUCKET',
]

function parseTargetIds() {
  const arg = process.argv.find((a) => a.startsWith('--ids='))
  if (!arg) return null
  const ids = arg.split('=')[1].split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0)
  if (ids.length === 0) throw new Error('Invalid --ids argument: must be comma-separated positive integers')
  return ids
}

function validateEnv() {
  const missing = REQUIRED_ENV.filter((k) => !process.env[k])
  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`)
  }
}

function buildPgSsl() {
  const certPath = process.env.PGSSLROOTCERT
  if (!certPath) {
    throw new Error('PGSSLROOTCERT environment variable is required for Supabase connection')
  }
  if (!fs.existsSync(certPath)) {
    throw new Error(`SSL certificate file not found: ${certPath}`)
  }
  try {
    return { ca: fs.readFileSync(certPath, 'utf8'), rejectUnauthorized: true }
  } catch (err) {
    throw new Error(`Failed to read SSL certificate: ${err.message}`)
  }
}

function normalizeValue(v) {
  if (v instanceof Date) return v.toISOString()
  return v
}

const PRODUCT_FIELDS = [
  'name', 'subtitle', 'description', 'price', 'oldPrice', 'badge', 'mark',
  'visualBg', 'screenBg', 'imagePath', 'stock', 'weightGrams',
  'packageLengthCm', 'packageWidthCm', 'packageHeightCm', 'isActive',
  'createdAt', 'updatedAt',
]

function productsDiffer(a, b) {
  return PRODUCT_FIELDS.some((f) => normalizeValue(a[f]) !== normalizeValue(b[f]))
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function encodePathSegments(segments) {
  return segments.map((s) => encodeURIComponent(s)).join('/')
}

function safeResolve(base, target) {
  const resolved = path.resolve(base, target)
  if (!resolved.startsWith(path.resolve(base) + path.sep) && resolved !== path.resolve(base)) {
    throw new Error(`Path traversal attempt detected: ${target}`)
  }
  return resolved
}

async function safeClose(label, fn) {
  try {
    await fn()
  } catch (err) {
    console.error(`Cleanup warning (${label}): ${err.message}`)
  }
}

async function checkImageExists(supabaseUrl, bucket, secretKey, encodedPath) {
  const headRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`,
    { method: 'HEAD', headers: { apikey: secretKey } }
  )

  if (headRes.ok) {
    return { exists: true, size: Number(headRes.headers.get('content-length')) || null, accessError: null }
  }
  if (headRes.status === 404) {
    return { exists: false, size: null, accessError: null }
  }
  if (headRes.status === 400) {
    const listRes = await fetch(
      `${supabaseUrl}/storage/v1/object/list/${bucket}`,
      {
        method: 'POST',
        headers: { apikey: secretKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: encodedPath.split('/').slice(0, -1).join('/') + '/' }),
      }
    )
    if (!listRes.ok) {
      return { exists: false, size: null, accessError: `Storage List API failed: HTTP ${listRes.status}` }
    }
    const listJson = await listRes.json()
    if (!Array.isArray(listJson)) {
      throw new Error(`Storage List API returned invalid response: expected array`)
    }
    const fileName = encodedPath.split('/').pop()
    const exactMatch = listJson.some((obj) => obj && obj.name === fileName)
    return { exists: exactMatch, size: null, accessError: null }
  }
  return { exists: false, size: null, accessError: `HTTP ${headRes.status}` }
}

async function getRemoteImageHash(supabaseUrl, bucket, secretKey, encodedPath) {
  const getRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`,
    { method: 'GET', headers: { apikey: secretKey } }
  )
  if (!getRes.ok) {
    throw new Error(`Failed to read existing image for checksum: HTTP ${getRes.status}`)
  }
  const remoteBuffer = Buffer.from(await getRes.arrayBuffer())
  return { size: remoteBuffer.length, hash: sha256(remoteBuffer) }
}

async function uploadImage(supabaseUrl, bucket, secretKey, encodedPath, imageBuffer, contentType) {
  const putRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`,
    {
      method: 'POST',
      headers: {
        apikey: secretKey,
        'Content-Type': contentType,
        'x-upsert': 'false',
      },
      body: imageBuffer,
    }
  )
  if (!putRes.ok) {
    const text = await putRes.text().catch(() => '')
    throw new Error(`Storage upload failed: ${putRes.status} ${text}`)
  }
}

async function deleteImage(supabaseUrl, bucket, secretKey, encodedPath) {
  const delRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`,
    { method: 'DELETE', headers: { apikey: secretKey } }
  )
  if (!delRes.ok) {
    const text = await delRes.text().catch(() => '')
    throw new Error(`Storage delete failed: ${delRes.status} ${text}`)
  }
}

async function main() {
  validateEnv()
  const targetIds = parseTargetIds()
  console.log(`Mode: ${DRY_RUN ? 'DRY-RUN (no writes)' : 'LIVE'}`)
  if (targetIds) console.log(`Target IDs: ${targetIds.join(', ')}`)

  // Copy local PGlite data to a temp directory so the original .data is never touched
  await fsp.rm(TEMP_DB_DIR, { recursive: true, force: true })
  await fsp.mkdir(TEMP_DB_DIR, { recursive: true })
  await fsp.cp(LOCAL_DB_DIR, TEMP_DB_DIR, { recursive: true })

  const nodeFS = new NodeFS(TEMP_DB_DIR)
  const localDb = new PGlite(TEMP_DB_DIR, { fs: nodeFS })

  const pool = new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    max: 1,
    ssl: buildPgSsl(),
  })

  try {
    // 1. Schema check: products.description must exist (migration 0006)
    const descCheck = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'products' AND column_name = 'description'`
    )
    if (descCheck.rows.length === 0) {
      throw new Error('Column products.description missing — migration 0006 may not be applied on Supabase')
    }
    console.log('Schema check: products.description exists')

    // 2. Read products from local PGlite (read-only copy)
    const result = await localDb.query('SELECT * FROM products ORDER BY id')
    let products = result.rows

    if (targetIds) {
      products = products.filter((p) => targetIds.includes(p.id))
      const missingIds = targetIds.filter((id) => !products.some((p) => p.id === id))
      if (missingIds.length > 0) {
        throw new Error(`Products not found in local database: ${missingIds.join(', ')}`)
      }
    }

    console.log(`Local products to process: ${products.length}`)
    for (const p of products) {
      console.log(`  id=${p.id}, name="${p.name}", imagePath=${p.imagePath}`)
    }

    // 3. Pre-validation: compare all products with Supabase
    const classifications = { identical: [], new: [], conflicting: [] }
    for (const product of products) {
      const existing = await pool.query('SELECT * FROM products WHERE id = $1', [product.id])
      if (existing.rows.length === 0) {
        classifications.new.push(product)
        console.log(`Product id=${product.id}: new (will be inserted)`)
      } else if (productsDiffer(existing.rows[0], product)) {
        classifications.conflicting.push({ local: product, remote: existing.rows[0] })
        console.error(`Product id=${product.id}: CONFLICT — exists in Supabase but data differs from local source`)
      } else {
        classifications.identical.push(product)
        console.log(`Product id=${product.id}: already identical, skipping`)
      }
    }

    if (classifications.conflicting.length > 0) {
      throw new Error(`Migration aborted: ${classifications.conflicting.length} product(s) conflict with existing Supabase records`)
    }

    // 4. Image pre-validation for each product with imagePath
    const bucket = process.env.SUPABASE_STORAGE_BUCKET
    const supabaseUrl = process.env.SUPABASE_URL
    const secretKey = process.env.SUPABASE_SECRET_KEY

    const imageUploads = new Map()

    for (const product of classifications.new) {
      if (!product.imagePath) {
        console.log(`Product id=${product.id}: no imagePath, skipping image upload`)
        continue
      }

      const localImagePath = safeResolve(BLOB_BASE_DIR, product.imagePath)
      if (!fs.existsSync(localImagePath)) {
        throw new Error(`Image file not found for product ${product.id}: ${localImagePath}`)
      }

      const imageBuffer = await fsp.readFile(localImagePath)
      const localSize = imageBuffer.length
      const localHash = sha256(imageBuffer)

      const ext = path.extname(localImagePath).toLowerCase()
      const contentType = ext === '.webp' ? 'image/webp' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.png' ? 'image/png' : 'application/octet-stream'

      const encodedPath = encodePathSegments(product.imagePath.split('/'))

      const { exists, size: remoteSize, accessError } = await checkImageExists(supabaseUrl, bucket, secretKey, encodedPath)
      if (accessError) {
        throw new Error(`Cannot verify target image in storage (${product.imagePath}): ${accessError}`)
      }

      let remoteHash = null
      let remoteImageSize = null

      if (exists) {
        const { size, hash } = await getRemoteImageHash(supabaseUrl, bucket, secretKey, encodedPath)
        remoteImageSize = size
        remoteHash = hash
        if (remoteImageSize !== localSize || remoteHash !== localHash) {
          throw new Error(`Image conflict: ${product.imagePath} exists in storage but differs from local file`)
        }
        console.log(`Image ${product.imagePath}: already exists and matches local file, skipping upload`)
      } else {
        imageUploads.set(product.id, { storagePath: product.imagePath, encodedPath, imageBuffer, localSize, localHash, contentType })
        if (DRY_RUN) {
          console.log(`[DRY-RUN] Would upload image to ${product.imagePath} (${localSize} bytes, ${contentType})`)
        }
      }
    }

    // 5. Insert new products inside a transaction
    if (DRY_RUN) {
      for (const product of classifications.new) {
        console.log(`[DRY-RUN] Would insert product id=${product.id} name=${product.name}`)
      }
      console.log('[DRY-RUN] Would update products_id_seq sequence')
    } else if (classifications.new.length > 0) {
      const productIds = classifications.new.map((p) => p.id)
      const client = await pool.connect()
      let commitOutcome = 'unknown'
      let commitAttempted = false
      let insertSucceeded = false
      const uploadedInThisRun = new Set()

      try {
        await client.query('BEGIN')
        for (const product of classifications.new) {
          await client.query(
            `INSERT INTO products (
              id, name, subtitle, description, price,
              "oldPrice", badge, mark, "visualBg", "screenBg",
              "imagePath", stock, "weightGrams", "packageLengthCm",
              "packageWidthCm", "packageHeightCm", "isActive",
              "createdAt", "updatedAt"
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
            [
              product.id, product.name, product.subtitle, product.description, product.price,
              product.oldPrice, product.badge, product.mark, product.visualBg, product.screenBg,
              product.imagePath, product.stock, product.weightGrams, product.packageLengthCm,
              product.packageWidthCm, product.packageHeightCm, product.isActive,
              product.createdAt, product.updatedAt,
            ]
          )
          console.log(`Product id=${product.id} inserted`)

          if (DIAGNOSTIC_ONLY) {
            console.log(`[DIAGNOSTIC] Skipping image upload for product id=${product.id}`)
          } else {
            const uploadInfo = imageUploads.get(product.id)
            if (uploadInfo) {
              await uploadImage(supabaseUrl, bucket, secretKey, uploadInfo.encodedPath, uploadInfo.imageBuffer, uploadInfo.contentType)
              console.log(`Image uploaded to ${uploadInfo.storagePath}`)
              uploadedInThisRun.add(uploadInfo.encodedPath)
            }
          }
        }
        insertSucceeded = true

        if (DIAGNOSTIC_ONLY) {
          await client.query('ROLLBACK')
          commitOutcome = 'rolledback'
          console.log('[DIAGNOSTIC] Transaction deliberately rolled back — no data permanently written')
        } else {
          commitAttempted = true
          const commitResult = await client.query('COMMIT')
          if (commitResult.command === 'COMMIT') {
            commitOutcome = 'committed'
            console.log('Transaction committed successfully')
          } else if (commitResult.command === 'ROLLBACK') {
            commitOutcome = 'rolledback'
            console.error('Transaction command tag was ROLLBACK instead of COMMIT')
          } else {
            console.error(`Transaction command tag was '${commitResult.command}', expected COMMIT`)
          }
        }
      } catch (err) {
        console.error(`Original error: message=${err.message}, code=${err.code}, detail=${err.detail}, hint=${err.hint}, schema=${err.schema}, table=${err.table}, column=${err.column}, constraint=${err.constraint}`)
        if (!commitAttempted) {
          try {
            await client.query('ROLLBACK')
            commitOutcome = 'rolledback'
            console.log('Transaction rolled back (error before COMMIT)')
          } catch {
            commitOutcome = 'unknown'
            console.error('Rollback failed before COMMIT was attempted')
          }
        } else {
          commitOutcome = 'unknown'
        }
      } finally {
        if (commitOutcome !== 'committed' && commitOutcome !== 'rolledback') {
          try {
            await client.end()
          } catch {
            // ignore
          }
        } else {
          client.release()
        }
      }

      // Post-check for unknown outcome: verify all product fields match local source
      if (commitOutcome === 'unknown') {
        try {
          const verifyClient = await pool.connect()
          try {
            const foundRows = await verifyClient.query(
              `SELECT id, name, subtitle, description, price,
                       "oldPrice", badge, mark, "visualBg", "screenBg",
                       "imagePath", stock, "weightGrams", "packageLengthCm",
                       "packageWidthCm", "packageHeightCm", "isActive",
                       "createdAt", "updatedAt"
                FROM products WHERE id = ANY($1::int[])`,
              [productIds]
            )
            const foundMap = new Map()
            for (const r of foundRows.rows) {
              foundMap.set(Number(r.id), r)
            }

            const foundIds = Array.from(foundMap.keys())
            const allFound = productIds.every((id) => foundMap.has(id))
            let allFieldsMatch = true

            for (const product of classifications.new) {
              const remote = foundMap.get(product.id)
              if (!remote) continue
              for (const f of PRODUCT_FIELDS) {
                if (normalizeValue(remote[f]) !== normalizeValue(product[f])) {
                  allFieldsMatch = false
                  console.error(`Field mismatch for product id=${product.id}: ${f} local=${normalizeValue(product[f])} remote=${normalizeValue(remote[f])}`)
                }
              }
            }

            if (allFound && allFieldsMatch && foundIds.length === productIds.length) {
              commitOutcome = 'committed'
              console.log('Commit outcome verified as committed via post-check (all products and fields match)')
            } else if (!allFound) {
              console.error(`Commit outcome unknown: missing products (found ${foundIds.length} of ${productIds.length})`)
            } else {
              console.error('Commit outcome unknown: field mismatches detected')
            }
          } finally {
            verifyClient.release()
          }
        } catch (verifyErr) {
          console.error(`Cannot verify commit outcome: ${verifyErr.message}. Images will be preserved for safety.`)
        }
      }

      // Handle rollback cleanup — only for proven rollback, never unknown, never diagnostic
      if (commitOutcome === 'rolledback' && !DIAGNOSTIC_ONLY) {
        for (const encodedPath of uploadedInThisRun) {
          try {
            await deleteImage(supabaseUrl, bucket, secretKey, encodedPath)
            console.log(`Orphaned image ${encodedPath} deleted after transaction rollback`)
          } catch (delErr) {
            console.error(`Orphaned image cleanup failed: ${delErr.message}. Manual cleanup may be required for ${encodedPath}`)
          }
        }
      }

      if (commitOutcome === 'committed') {
        try {
          await pool.query(`
            SELECT setval('products_id_seq', GREATEST(
              (SELECT last_value FROM products_id_seq),
              (SELECT COALESCE(MAX(id), 0) FROM products)
            ), true)`)
          console.log('Sequence products_id_seq updated (forward only)')
        } catch (err) {
          console.error(`Products committed successfully, but sequence update failed: ${err.message}. Manual sequence reset may be required.`)
          process.exitCode = 1
        }
      } else if (commitOutcome === 'rolledback') {
        if (DIAGNOSTIC_ONLY) {
          if (insertSucceeded) {
            console.log('[DIAGNOSTIC] Diagnostic test complete: INSERT succeeded, rollback confirmed. Product data not permanently saved.')
          } else {
            console.error('[DIAGNOSTIC] Diagnostic failed: INSERT did not succeed before rollback.')
            process.exitCode = 1
          }
        } else {
          throw new Error('Transaction rolled back')
        }
      } else {
        throw new Error('Commit outcome unknown: images preserved for safety. Manual verification required.')
      }
    }

    if (!DIAGNOSTIC_ONLY) {
      console.log('Migration completed successfully')
    }
  } finally {
    await safeClose('PGlite', () => localDb.close())
    await safeClose('PostgreSQL pool', () => pool.end())
    await safeClose('temp directory', () => fsp.rm(TEMP_DB_DIR, { recursive: true, force: true }))
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})