
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import crypto from 'node:crypto'

const EXPECTED_CA_FINGERPRINT256 = '80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA'

function resolvePgSsl() {
  const isNodePostgres = dbDriver === 'node-postgres'

  // 1. PGSSLROOTCERT_CONTENT — PEM content directly (highest priority; Netlify)
  const certContent = process.env.PGSSLROOTCERT_CONTENT
  if (certContent) {
    const normalized = certContent.replace(/\\n/g, '\n')
    let caParseSuccess = false
    let fingerprintMatch = false
    try {
      const cert = new crypto.X509Certificate(normalized)
      caParseSuccess = true
      fingerprintMatch = cert.fingerprint256 === EXPECTED_CA_FINGERPRINT256
    } catch {
      caParseSuccess = false
      fingerprintMatch = false
    }
    const newlineCount = (normalized.match(/\n/g) || []).length
    const escapedNewlineCount = (certContent.match(/\\n/g) || []).length
    console.log('CA_SOURCE: PGSSLROOTCERT_CONTENT')
    console.log(`CA_PARSE_SUCCESS: ${caParseSuccess}`)
    console.log(`CA_BYTE_LENGTH: ${Buffer.byteLength(normalized, 'utf8')}`)
    console.log(`CA_FINGERPRINT_MATCH: ${fingerprintMatch}`)
    console.log(`CA_NEWLINE_COUNT: ${newlineCount}`)
    console.log(`CA_ESCAPED_NEWLINE_COUNT: ${escapedNewlineCount}`)
    return { ca: normalized, rejectUnauthorized: true }
  }

  // 2. PGSSLROOTCERT as direct PEM content
  const certValue = process.env.PGSSLROOTCERT
  if (certValue && certValue.includes('BEGIN CERTIFICATE')) {
    return { ca: certValue.replace(/\\n/g, '\n'), rejectUnauthorized: true }
  }

  // 3. PGSSLROOTCERT as file path (local development)
  if (certValue) {
    try {
      return { ca: fs.readFileSync(certValue, 'utf8'), rejectUnauthorized: true }
    } catch {
      // fall through to error below
    }
  }

  if (isNodePostgres) {
    throw new Error('PGSSLROOTCERT_CONTENT or PGSSLROOTCERT (PEM content or file path) is required for node-postgres with SSL enabled')
  }

  return false
}
const rawDbDriver = process.env.MOBILEPLUS_DB_DRIVER
const dbDriver = rawDbDriver?.trim().toLowerCase()
const pgSsl = resolvePgSsl()

const isNodePostgres = dbDriver === 'node-postgres'
const isNetlify = process.env.NETLIFY === 'true'

if (isNetlify && !isNodePostgres) {
  throw new Error(
    `[nuxt-hub] On Netlify, MOBILEPLUS_DB_DRIVER must be 'node-postgres' (after trim + lowercase). `
    + `Ensure the value is set correctly in Netlify Build Environment Variables.`
  )
}

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  devtools: { enabled: true },

  runtimeConfig: {
    public: {
      shippingCost: '',

      // اطلاعات تماس فروشگاه — در صورت خالی بودن، بخش مربوطه نمایش داده نمی‌شود
      contactPhone: '',
      contactEmail: '',
      contactAddress: '',
      contactWhatsapp: '',
      contactHours: '',

      // آدرس عمومی Supabase Storage Bucket (بدون کلید یا Symbol راز)
      storagePublicBaseUrl: '',
    },
    adminUsername: process.env.NUXT_ADMIN_USERNAME || '',
    adminPasswordHash: process.env.NUXT_ADMIN_PASSWORD_HASH || '',
    appOrigin: process.env.NUXT_APP_ORIGIN || '',
    session: {
      maxAge: 28800,
    },
  },

  css: [
    '@fontsource/poppins/400.css',
    '@fontsource/poppins/500.css',
    '@fontsource/poppins/600.css',
    '@fontsource/poppins/700.css',
    '@fontsource/poppins/800.css',
    '@fontsource/poppins/900.css',
    '~/assets/css/main.css',
  ],

  modules: ['@nuxthub/core', 'nuxt-auth-utils'],

  hub: {
    // Development از داده اصلی (.data / PGlite)؛ Production از PostgreSQL (node-postgres)
    dir: process.env.NUXT_HUB_DIR || '.data',
    db: {
      dialect: 'postgresql',
      driver: isNodePostgres ? 'node-postgres' : 'pglite',
      applyMigrationsDuringBuild: false,
      connection: isNodePostgres
        ? { max: 1, ssl: pgSsl }
        : { max: 1 },
    },
    blob: true,
  },

  vite: {
    plugins: [
      tailwindcss(),
    ],
  },
})
