import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import { SiteContentPayload } from '../../types/cms.types.js';

const MAIN_CONTENT_ID = 'main';
const CMS_CONTENT_CACHE_KEY = 'cms:content:main';
const CMS_CACHE_TTL_SECONDS = 300;

interface CachedCmsContent {
  content: SiteContentPayload | null;
}

export class CmsService {
  static async getContent(): Promise<SiteContentPayload | null> {
    const cached = await CacheService.get<CachedCmsContent>(CMS_CONTENT_CACHE_KEY);
    if (cached !== null) {
      return cached.content;
    }

    const row = await prisma.siteContent.findUnique({
      where: { id: MAIN_CONTENT_ID },
      select: { data: true },
    });

    const content = row ? (row.data as unknown as SiteContentPayload) : null;
    await CacheService.set(CMS_CONTENT_CACHE_KEY, { content }, CMS_CACHE_TTL_SECONDS);

    return content;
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

    const savedContent = saved.data as unknown as SiteContentPayload;
    await CacheService.set(CMS_CONTENT_CACHE_KEY, { content: savedContent }, CMS_CACHE_TTL_SECONDS);

    return savedContent;
  }
}
