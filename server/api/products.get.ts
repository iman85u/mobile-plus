import { db, schema } from '@nuxthub/db'
import { asc, eq } from 'drizzle-orm'

export default defineEventHandler(async () => {
  const allProducts = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.isActive, true))
    .orderBy(asc(schema.products.id))

  return allProducts
})