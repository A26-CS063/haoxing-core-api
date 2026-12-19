import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockConfig, mockUrl, mockUploadStream, mockEnv } = vi.hoisted(() => ({
  mockConfig: vi.fn(),
  mockUrl: vi.fn(),
  mockUploadStream: vi.fn(),
  mockEnv: {
    CLOUDINARY_CLOUD_NAME: undefined as string | undefined,
    CLOUDINARY_API_KEY: undefined as string | undefined,
    CLOUDINARY_API_SECRET: undefined as string | undefined,
    CLOUDINARY_URL: undefined as string | undefined,
    CLOUDINARY_UPLOAD_FOLDER: 'haoxing/cms',
  },
}));

vi.mock('cloudinary', () => ({
  v2: {
    config: mockConfig,
    url: mockUrl,
    uploader: {
      upload_stream: mockUploadStream,
    },
  },
}));

vi.mock('../env.js', () => ({
  env: mockEnv,
}));

import {
  getCloudinaryClient,
  getCloudinaryUploadFolder,
  isCloudinaryConfigured,
  uploadImageBufferToCloudinary,
} from '../cloudinary.js';

describe('Cloudinary Config Helper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv.CLOUDINARY_CLOUD_NAME = undefined;
    mockEnv.CLOUDINARY_API_KEY = undefined;
    mockEnv.CLOUDINARY_API_SECRET = undefined;
    mockEnv.CLOUDINARY_URL = undefined;
    mockEnv.CLOUDINARY_UPLOAD_FOLDER = 'haoxing/cms';
  });

  it('should report unconfigured when credentials are missing or CLOUDINARY_URL is invalid', () => {
    expect(isCloudinaryConfigured()).toBe(false);
    expect(() => getCloudinaryClient()).toThrow('Cloudinary credentials are not configured');

    for (const invalidUrl of [
      'https://mykey:mysecret@mycloud',
      'cloudinary://onlykey@mycloud',
      'not-a-valid-url',
    ]) {
      mockEnv.CLOUDINARY_URL = invalidUrl;
      expect(isCloudinaryConfigured()).toBe(false);
    }
  });

  it('should support CLOUDINARY_URL fallback, explicit credentials, and skip redundant config calls', () => {
    mockEnv.CLOUDINARY_URL = 'cloudinary://mykey:mysecret@mycloud';
    expect(isCloudinaryConfigured()).toBe(true);

    getCloudinaryClient();
    getCloudinaryClient();
    expect(mockConfig).toHaveBeenCalledTimes(1);
    expect(mockConfig).toHaveBeenCalledWith({
      cloud_name: 'mycloud',
      api_key: 'mykey',
      api_secret: 'mysecret',
      secure: true,
    });

    mockEnv.CLOUDINARY_URL = undefined;
    mockEnv.CLOUDINARY_CLOUD_NAME = 'explicit-cloud';
    mockEnv.CLOUDINARY_API_KEY = 'explicit-key';
    mockEnv.CLOUDINARY_API_SECRET = 'explicit-secret';
    expect(isCloudinaryConfigured()).toBe(true);

    getCloudinaryClient();
    expect(mockConfig).toHaveBeenCalledTimes(2);
    expect(mockConfig).toHaveBeenLastCalledWith({
      cloud_name: 'explicit-cloud',
      api_key: 'explicit-key',
      api_secret: 'explicit-secret',
      secure: true,
    });
  });

  it('should normalize upload folder path for section and fallback when blank', () => {
    expect(getCloudinaryUploadFolder()).toBe('haoxing/cms/hero');

    mockEnv.CLOUDINARY_UPLOAD_FOLDER = '/custom/cms/';
    expect(getCloudinaryUploadFolder('tutors')).toBe('custom/cms/tutors');

    mockEnv.CLOUDINARY_UPLOAD_FOLDER = '///';
    expect(getCloudinaryUploadFolder('general')).toBe('haoxing/cms/general');
  });

  it('should apply incoming optimization, generate auto delivery URL, and handle error or empty result', async () => {
    mockEnv.CLOUDINARY_CLOUD_NAME = 'cloud-a';
    mockEnv.CLOUDINARY_API_KEY = 'key-a';
    mockEnv.CLOUDINARY_API_SECRET = 'secret-a';

    mockUrl.mockReturnValueOnce(
      'https://res.cloudinary.com/cloud-a/image/upload/f_auto,q_auto/v123/haoxing/cms/hero/test'
    );
    mockUploadStream.mockImplementationOnce(
      (
        _options: unknown,
        callback: (err: Error | undefined, result: Record<string, unknown> | undefined) => void
      ) => ({
        end: () =>
          callback(undefined, {
            secure_url: 'https://res.cloudinary.com/cloud-a/image/upload/v123/test.webp',
            public_id: 'haoxing/cms/hero/test',
            version: 123,
            format: 'webp',
            bytes: 420,
            width: 800,
            height: 600,
          }),
      })
    );

    const okResult = await uploadImageBufferToCloudinary(Buffer.from('img'), {
      folder: 'haoxing/cms/hero',
    });
    expect(mockUploadStream).toHaveBeenCalledWith(
      {
        folder: 'haoxing/cms/hero',
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        unique_filename: true,
        overwrite: false,
        format: 'webp',
        transformation: [{ width: 1920, crop: 'limit', quality: 'auto:good' }],
      },
      expect.any(Function)
    );
    expect(mockUrl).toHaveBeenCalledWith('haoxing/cms/hero/test', {
      secure: true,
      version: 123,
      fetch_format: 'auto',
      quality: 'auto',
    });
    expect(okResult).toEqual({
      imageUrl:
        'https://res.cloudinary.com/cloud-a/image/upload/f_auto,q_auto/v123/haoxing/cms/hero/test',
      url: 'https://res.cloudinary.com/cloud-a/image/upload/f_auto,q_auto/v123/haoxing/cms/hero/test',
      publicId: 'haoxing/cms/hero/test',
      format: 'webp',
      bytes: 420,
      width: 800,
      height: 600,
    });

    mockUrl.mockReturnValueOnce('');
    mockUploadStream.mockImplementationOnce(
      (
        _options: unknown,
        callback: (err: Error | undefined, result: Record<string, unknown> | undefined) => void
      ) => ({
        end: () =>
          callback(undefined, {
            secure_url: 'https://res.cloudinary.com/cloud-a/image/upload/v1/no-dims.webp',
            public_id: 'haoxing/cms/hero/no-dims',
            format: 'webp',
            bytes: 200,
          }),
      })
    );

    const noDimsResult = await uploadImageBufferToCloudinary(Buffer.from('img'), {
      folder: 'haoxing/cms/hero',
    });
    expect(mockUrl).toHaveBeenLastCalledWith('haoxing/cms/hero/no-dims', {
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
    });
    expect(noDimsResult).toEqual({
      imageUrl: 'https://res.cloudinary.com/cloud-a/image/upload/v1/no-dims.webp',
      url: 'https://res.cloudinary.com/cloud-a/image/upload/v1/no-dims.webp',
      publicId: 'haoxing/cms/hero/no-dims',
      format: 'webp',
      bytes: 200,
      width: null,
      height: null,
    });

    mockUploadStream.mockImplementationOnce(
      (_options: unknown, callback: (err: Error | undefined) => void) => ({
        end: () => callback(new Error('Upload rejected')),
      })
    );

    await expect(
      uploadImageBufferToCloudinary(Buffer.from('img'), { folder: 'haoxing/cms/hero' })
    ).rejects.toThrow('Upload rejected');

    mockUploadStream.mockImplementationOnce(
      (_options: unknown, callback: (err: Error | undefined, result?: unknown) => void) => ({
        end: () => callback(undefined, undefined),
      })
    );

    await expect(
      uploadImageBufferToCloudinary(Buffer.from('img'), { folder: 'haoxing/cms/hero' })
    ).rejects.toThrow('Cloudinary upload returned no result');
  });
});
