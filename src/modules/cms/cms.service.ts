import { Prisma } from '../../../generated/prisma/client.js';
import {
  deleteImageFromCloudinary,
  getCloudinaryUploadFolder,
  isCloudinaryConfigured,
  uploadImageBufferToCloudinary,
} from '../../config/cloudinary.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import {
  CmsImageUploadResult,
  CmsUploadSection,
  SiteContentPayload,
} from '../../types/cms.types.js';

export class CmsUploadError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'CmsUploadError';
  }
}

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

  static async uploadImage(
    buffer: Buffer,
    section: CmsUploadSection = 'hero'
  ): Promise<CmsImageUploadResult> {
    if (!isCloudinaryConfigured()) {
      throw new CmsUploadError(503, 'Layanan penyimpanan gambar Cloudinary belum dikonfigurasi');
    }

    const folder = getCloudinaryUploadFolder(section);

    try {
      return await uploadImageBufferToCloudinary(buffer, { folder });
    } catch (error) {
      console.error('[ERROR] Cloudinary CMS image upload failed:', error);
      throw new CmsUploadError(502, 'Gagal mengunggah gambar ke layanan penyimpanan');
    }
  }

  static extractCloudinaryPublicId(imageUrl: string): string | null {
    try {
      const parsed = new URL(imageUrl);
      const marker = '/image/upload/';
      const idx = parsed.pathname.indexOf(marker);
      if (idx === -1) return null;

      let tail = parsed.pathname.slice(idx + marker.length);
      const segments = tail.split('/').filter(Boolean);
      // Skip transformation/version segments before the folder path
      const versionIdx = segments.findIndex((seg) => /^v\d+$/.test(seg));
      if (versionIdx >= 0 && versionIdx + 1 < segments.length) {
        tail = segments.slice(versionIdx + 1).join('/');
      } else {
        // Strip leading transformation segments (e.g. f_auto,q_auto)
        const nonTransform = segments.filter((seg) => !seg.includes(',') && !seg.includes('_auto'));
        tail = nonTransform.join('/');
      }

      const decoded = decodeURIComponent(tail).replace(/\.[a-zA-Z0-9]+$/, '');
      return decoded || null;
    } catch {
      return null;
    }
  }

  static async deleteImage(input: {
    publicId?: string;
    imageUrl?: string;
  }): Promise<{ deleted: boolean; publicId: string }> {
    if (!isCloudinaryConfigured()) {
      throw new CmsUploadError(503, 'Layanan penyimpanan gambar Cloudinary belum dikonfigurasi');
    }

    const resolvedPublicId =
      input.publicId?.trim() ||
      (input.imageUrl ? this.extractCloudinaryPublicId(input.imageUrl) : null);

    if (!resolvedPublicId) {
      throw new CmsUploadError(400, 'Public ID atau URL gambar Cloudinary tidak valid');
    }

    try {
      const deleted = await deleteImageFromCloudinary(resolvedPublicId);
      return { deleted, publicId: resolvedPublicId };
    } catch (error) {
      console.error('[ERROR] Cloudinary CMS image delete failed:', error);
      throw new CmsUploadError(502, 'Gagal menghapus gambar dari layanan penyimpanan');
    }
  }
}
