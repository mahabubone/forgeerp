import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { attachments } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { isAllowedMime, MAX_SIZE_BYTES, safeFileName } from './file-validation';

const STORAGE_DIR = path.resolve(process.cwd(), 'storage/attachments');

@Injectable()
export class FilesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async upload(organizationId: string, user: RequestUser, file: Express.Multer.File, entityType?: string, entityId?: string) {
    if (!file || !isAllowedMime(file.mimetype)) throw new BadRequestException('Unsupported file type');
    if (file.size > MAX_SIZE_BYTES) throw new BadRequestException('File is too large');
    await fs.mkdir(STORAGE_DIR, { recursive: true });
    const storagePath = path.join(STORAGE_DIR, `${Date.now()}-${safeFileName(file.originalname)}`);
    await fs.writeFile(storagePath, file.buffer);

    const [record] = await this.db
      .insert(attachments)
      .values({
        organizationId,
        uploadedBy: user.userId,
        fileName: safeFileName(file.originalname),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storagePath,
        entityType: entityType ?? null,
        entityId: entityId ?? null,
      })
      .returning();
    await this.audit.record({
      organizationId,
      actorId: user.userId,
      action: 'attachment.created',
      entityType: entityType ?? 'attachment',
      entityId: entityId ?? record.id,
      summary: `Uploaded ${record.fileName}`,
    });
    return { id: record.id, fileName: record.fileName, mimeType: record.mimeType, sizeBytes: record.sizeBytes };
  }

  list(organizationId: string) {
    return this.db
      .select({
        id: attachments.id,
        fileName: attachments.fileName,
        mimeType: attachments.mimeType,
        sizeBytes: attachments.sizeBytes,
        entityType: attachments.entityType,
        entityId: attachments.entityId,
        createdAt: attachments.createdAt,
      })
      .from(attachments)
      .where(eq(attachments.organizationId, organizationId));
  }

  async download(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(attachments)
      .where(and(eq(attachments.id, id), eq(attachments.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Attachment not found');
    return { ...record, buffer: await fs.readFile(record.storagePath) };
  }

  async remove(organizationId: string, id: string, user: RequestUser) {
    const record = await this.download(organizationId, id);
    await fs.unlink(record.storagePath).catch(() => undefined);
    await this.db.delete(attachments).where(eq(attachments.id, id));
    await this.audit.record({
      organizationId,
      actorId: user.userId,
      action: 'attachment.deleted',
      entityType: 'attachment',
      entityId: id,
      summary: `Deleted ${record.fileName}`,
    });
    return { ok: true as const };
  }
}