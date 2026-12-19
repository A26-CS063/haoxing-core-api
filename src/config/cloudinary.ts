import { v2 as cloudinary, UploadApiErrorResponse, UploadApiResponse } from 'cloudinary';
import { CmsImageUploadResult, CmsUploadSection } from '../types/cms.types.js';
import { env } from './env.js';

let configuredSignature: string | null = null;

interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function parseCloudinaryUrl(rawUrl: string): CloudinaryCredentials | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'cloudinary:') {
      return null;
    }
    const cloudName = parsed.hostname.trim();
    const apiKey = decodeURIComponent(parsed.username).trim();
    const apiSecret = decodeURIComponent(parsed.password).trim();

    if (!cloudName || !apiKey || !apiSecret) {
      return null;
    }
    return { cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
}

function resolveCloudinaryCredentials(): CloudinaryCredentials | null {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim();

  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }

  if (env.CLOUDINARY_URL?.trim()) {
    return parseCloudinaryUrl(env.CLOUDINARY_URL.trim());
  }

  return null;
}

export function isCloudinaryConfigured(): boolean {
  return resolveCloudinaryCredentials() !== null;
}

export function getCloudinaryClient(): typeof cloudinary {
  const credentials = resolveCloudinaryCredentials();
  if (!credentials) {
    throw new Error('Cloudinary credentials are not configured');
  }

  const signature = `${credentials.cloudName}:${credentials.apiKey}:${credentials.apiSecret}`;
  if (configuredSignature !== signature) {
    cloudinary.config({
      cloud_name: credentials.cloudName,
      api_key: credentials.apiKey,
      api_secret: credentials.apiSecret,
      secure: true,
    });
    configuredSignature = signature;
  }

  return cloudinary;
}

export function getCloudinaryUploadFolder(section: CmsUploadSection = 'hero'): string {
  const baseFolder = env.CLOUDINARY_UPLOAD_FOLDER.trim().replace(/^\/+|\/+$/g, '') || 'haoxing/cms';
  return `${baseFolder}/${section}`;
}

export function uploadImageBufferToCloudinary(
  buffer: Buffer,
  options: { folder: string }
): Promise<CmsImageUploadResult> {
  const client = getCloudinaryClient();

  return new Promise((resolve, reject) => {
    const uploadStream = client.uploader.upload_stream(
      {
        folder: options.folder,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        unique_filename: true,
        overwrite: false,
        format: 'webp',
        transformation: [{ width: 1920, crop: 'limit', quality: 'auto:good' }],
      },
      (error?: UploadApiErrorResponse, result?: UploadApiResponse) => {
        if (error || !result) {
          reject(new Error(error?.message ?? 'Cloudinary upload returned no result'));
          return;
        }

        const optimizedUrl = client.url(result.public_id, {
          secure: true,
          ...(typeof result.version === 'number' ? { version: result.version } : {}),
          fetch_format: 'auto',
          quality: 'auto',
        });

        const finalUrl = optimizedUrl || result.secure_url;

        resolve({
          imageUrl: finalUrl,
          url: finalUrl,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
          width: typeof result.width === 'number' ? result.width : null,
          height: typeof result.height === 'number' ? result.height : null,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export async function deleteImageFromCloudinary(publicId: string): Promise<boolean> {
  const client = getCloudinaryClient();
  const result = (await client.uploader.destroy(publicId, {
    resource_type: 'image',
  })) as { result?: string };

  return result.result === 'ok' || result.result === 'not found';
}
