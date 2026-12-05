import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { SiteContentPayload } from '../../types/cms.types.js';

const MAIN_CONTENT_ID = 'main';

export class CmsService {
  static async getContent(): Promise<SiteContentPayload | null> {
    const row = await prisma.siteContent.findUnique({
      where: { id: MAIN_CONTENT_ID },
      select: { data: true },
    });

    if (!row) {
      return null;
    }

    return row.data as unknown as SiteContentPayload;
  }

  static async upsertContent(
    content: SiteContentPayload,
    adminUserId: string
  ): Promise<SiteContentPayload> {
    const jsonValue = content as unknown as Prisma.InputJsonValue;

    const saved = await prisma.siteContent.upsert({
      where: { id: MAIN_CONTENT_ID },
      create: {
        id: MAIN_CONTENT_ID,
        data: jsonValue,
        updatedBy: adminUserId,
      },
      update: {
        data: jsonValue,
        updatedBy: adminUserId,
      },
      select: { data: true },
    });

    return saved.data as unknown as SiteContentPayload;
  }
}
