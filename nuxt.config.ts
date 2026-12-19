
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'

function resolvePgSsl() {
  const isNodePostgres = process.env.MOBILEPLUS_DB_DRIVER === 'node-postgres'

  // 1. PGSSLROOTCERT_CONTENT — PEM content directly (highest priority; Netlify)
  const certContent = process.env.PGSSLROOTCERT_CONTENT
  if (certContent) {
    return { ca: certContent.replace(/\\n/g, '\n'), rejectUnauthorized: true }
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
const pgSsl = resolvePgSsl()

const isNodePostgres = process.env.MOBILEPLUS_DB_DRIVER === 'node-postgres'
const isNetlify = process.env.NETLIFY === 'true'

if (isNetlify && !isNodePostgres) {
  throw new Error(
    `[nuxt-hub] On Netlify, MOBILEPLUS_DB_DRIVER must be 'node-postgres'. `
    + `Received: ${process.env.MOBILEPLUS_DB_DRIVER ?? '<unset>'}. `
    + `Set MOBILEPLUS_DB_DRIVER=node-postgres in Netlify Build Environment Variables to avoid PGlite fallback.`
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
