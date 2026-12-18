import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    review: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      aggregate: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../../../config/redis.js', () => ({
  redisClient: null,
  isRedisConnected: false,
}));

import app from '../../../app.js';
import { prisma } from '../../../config/database.js';

const adminToken = jwt.sign(
  { userId: 'admin-uuid-123', email: 'admin@haoxing.id', role: 'admin' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const pemilikToken = jwt.sign(
  { userId: 'pemilik-uuid-456', email: 'pemilik@haoxing.id', role: 'pemilik' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const mockReview = {
  reviewId: 'RV0304',
  studentId: 'S0001',
  reviewDate: new Date('2026-12-02T00:00:00.000Z'),
  rating: 4,
  reviewText: 'Bagus',
  sentimentLabel: 'positif',
  labelSource: 'admin_manual',
  student: { fullName: 'Budi' },
};

describe('Reviews API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should enforce RBAC and cover list/detail/filter validation', async () => {
    const badQuery = await request(app)
      .get('/api/v1/reviews?rating=9')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badQuery.status).toBe(400);

    vi.mocked(prisma.review.count)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    vi.mocked(prisma.review.findMany).mockResolvedValue([mockReview as never]);
    vi.mocked(prisma.review.aggregate).mockResolvedValue({ _avg: { rating: 4 } } as never);

    const listRes = await request(app)
      .get('/api/v1/reviews?search=Bagus&studentId=S0001&rating=4&sentimentLabel=positif')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.summary.averageRating).toBe(4);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(mockReview as never);
    const detailOk = await request(app)
      .get('/api/v1/reviews/RV0304')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailOk.status).toBe(200);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(null);
    const detailMissing = await request(app)
      .get('/api/v1/reviews/RV9999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailMissing.status).toBe(404);

    const pemilikCreateBad = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({ studentId: 'S0001', rating: 0, reviewText: 'Test' });
    expect(pemilikCreateBad.status).toBe(400);
  });

  it('should handle create, update, delete, validation, and 404 errors for admin', async () => {
    const createBad = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S0001', rating: 0, reviewText: '' });
    expect(createBad.status).toBe(400);

    vi.mocked(prisma.student.findUnique).mockResolvedValueOnce(null);
    const createMissingStudent = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S9999', rating: 5, reviewText: 'Bagus' });
    expect(createMissingStudent.status).toBe(404);

    vi.mocked(prisma.student.findUnique).mockResolvedValueOnce({
      studentId: 'S0001',
      fullName: 'Budi',
    } as never);
    vi.mocked(prisma.review.findMany).mockResolvedValue([{ reviewId: 'RV0303' }] as never);
    vi.mocked(prisma.review.create).mockResolvedValue(mockReview as never);

    const createRes = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: 'S0001',
        reviewDate: '2026-12-02',
        rating: 4,
        reviewText: 'Bagus',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.reviewId).toBe('RV0304');

    const patchBad = await request(app)
      .patch('/api/v1/reviews/RV0304')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(patchBad.status).toBe(400);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(null);
    const patchMissing = await request(app)
      .patch('/api/v1/reviews/RV9999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5 });
    expect(patchMissing.status).toBe(404);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(mockReview as never);
    vi.mocked(prisma.review.update).mockResolvedValue({
      ...mockReview,
      rating: 5,
      reviewText: 'Sangat bagus',
    } as never);

    const patchRes = await request(app)
      .patch('/api/v1/reviews/RV0304')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5, reviewText: 'Sangat bagus', sentimentLabel: 'positif' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.rating).toBe(5);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(null);
    const deleteMissing = await request(app)
      .delete('/api/v1/reviews/RV9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteMissing.status).toBe(404);

    vi.mocked(prisma.review.findUnique).mockResolvedValueOnce(mockReview as never);
    vi.mocked(prisma.review.delete).mockResolvedValue(mockReview as never);
    const deleteRes = await request(app)
      .delete('/api/v1/reviews/RV0304')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
  });
});
