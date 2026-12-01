import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { documentSequences } from '../../db/schema';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export async function nextDocumentNumber(
  tx: Transaction,
  organizationId: string,
  documentType: string,
  defaultPrefix: string,
): Promise<string> {
  await tx
    .insert(documentSequences)
    .values({ organizationId, documentType, prefix: defaultPrefix, nextValue: 1 })
    .onConflictDoNothing();

  const [sequence] = await tx
    .update(documentSequences)
    .set({ nextValue: sql`${documentSequences.nextValue} + 1`, updatedAt: new Date() })
    .where(
      and(
        eq(documentSequences.organizationId, organizationId),
        eq(documentSequences.documentType, documentType),
      ),
    )
    .returning();

  const value = sequence.nextValue - 1;
  return `${sequence.prefix}-${new Date().getFullYear()}-${String(value).padStart(6, '0')}`;
}