import { createBlobStorage } from '@nuxthub/core/blob'
import { blob as hubBlob } from 'hub:blob'
import { sendRedirect } from 'h3'

type StorageDriver = ReturnType<typeof createBlobStorage>

interface SupabaseStorageDriver {
  name: 'supabase'
  put(pathname: string, body: Uint8Array, options?: { contentType?: string }): Promise<{
    pathname: string
    contentType?: string
    size: number
    uploadedAt: Date
  }>
  del(pathnames: string | string[]): Promise<void>
  serve(event: unknown, pathname: string): unknown
}

let _storage: StorageDriver | SupabaseStorageDriver | null = null

export function getStorage() {
  if (_storage) return _storage

  if (process.env.MOBILEPLUS_BLOB_DRIVER === 'supabase') {
    _storage = createSupabaseStorage()
  } else {
    _storage = hubBlob
  }

  return _storage
}

function encodePath(pathname: string): string {
  return pathname.split('/').map((segment) => encodeURIComponent(segment)).join('/')
}

function createSupabaseStorage(): SupabaseStorageDriver {
  const url = process.env.SUPABASE_URL
  const secretKey = process.env.SUPABASE_SECRET_KEY
  const bucket = process.env.SUPABASE_STORAGE_BUCKET

  const missing: string[] = []
  if (!url) missing.push('SUPABASE_URL')
  if (!secretKey) missing.push('SUPABASE_SECRET_KEY')
  if (!bucket) missing.push('SUPABASE_STORAGE_BUCKET')

  if (missing.length > 0) {
    throw new Error(`Missing Supabase credentials: ${missing.join(', ')}`)
  }

  const baseUrl = `${url}/storage/v1/object/${bucket}`
  const publicBase = `${url}/storage/v1/object/public/${bucket}`

  const headers = {
    apikey: secretKey as string,
  }

  return {
    name: 'supabase',
    async put(pathname, body, options) {
      const res = await fetch(`${baseUrl}/${encodePath(pathname)}`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': options?.contentType || 'application/octet-stream',
          'x-upsert': 'false',
        },
        body: body as unknown as BodyInit,
      })

      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`Supabase Storage upload failed: ${res.status} ${text}`)
      }

      return {
        pathname,
        contentType: options?.contentType,
        size: body.byteLength,
        uploadedAt: new Date(),
      }
    },
    async del(pathnames) {
      const paths = Array.isArray(pathnames) ? pathnames : [pathnames]
      await Promise.all(
        paths.map(async (p) => {
          const res = await fetch(`${baseUrl}/${encodePath(p)}`, {
            method: 'DELETE',
            headers,
          })

          if (!res.ok && res.status !== 404) {
            const text = await res.text().catch(() => '')
            throw new Error(`Supabase Storage delete failed: ${res.status} ${text}`)
          }
        })
      )
    },
    async serve(event, pathname) {
      const publicUrl = `${publicBase}/${encodePath(pathname)}`
      return sendRedirect(event as any, publicUrl, 302)
    },
  }
}

export function getPublicImageUrl(pathname: string | null | undefined): string {
  if (!pathname) return ''
  if (process.env.MOBILEPLUS_BLOB_DRIVER === 'supabase') {
    const url = process.env.SUPABASE_URL
    const bucket = process.env.SUPABASE_STORAGE_BUCKET
    if (url && bucket) {
      return `${url}/storage/v1/object/public/${bucket}/${encodePath(pathname)}`
    }
  }
  return `/images/${pathname}`
}
