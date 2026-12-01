import { describe, it, expect } from 'vitest';
import {
  createStudentSchema,
  studentIdParamSchema,
  studentQuerySchema,
  updateStudentSchema,
} from '../students.schema.js';

describe('Students Schema Validation', () => {
  describe('createStudentSchema', () => {
    it('should validate valid student input with defaults', () => {
      const result = createStudentSchema.safeParse({
        fullName: 'Nadia Putri Maharani',
        phone: '0812-3456-7810',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.fullName).toBe('Nadia Putri Maharani');
        expect(result.data.phone).toBe('0812-3456-7810');
        expect(result.data.status).toBe('calon');
        expect(result.data.hasPretest).toBe(false);
      }
    });

    it('should validate optional DS profile fields (city, age, highestHskCert, notes)', () => {
      const result = createStudentSchema.safeParse({
        fullName: 'Yolanda Tanoto',
        phone: '0895-3000-0000',
        city: 'Surabaya',
        age: 24,
        highestHskCert: 'HSK 2',
        status: 'Selesai',
        notes: 'Lulus kelas intensif',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe('selesai');
        expect(result.data.city).toBe('Surabaya');
        expect(result.data.age).toBe(24);
      }
    });

    it('should normalize uppercase/mixed-case status to lowercase enum', () => {
      const result = createStudentSchema.safeParse({
        fullName: 'Budi Santoso',
        phone: '0812-3456-7811',
        status: 'Calon',
        hasPretest: false,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe('calon');
      }
    });

    it('should fail when fullName is empty or whitespace only', () => {
      const result = createStudentSchema.safeParse({
        fullName: '   ',
        phone: '0812-3456-7810',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Nama lengkap siswa wajib diisi');
      }
    });

    it('should fail when phone is empty or whitespace only', () => {
      const result = createStudentSchema.safeParse({
        fullName: 'Nadia Putri',
        phone: '   ',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Nomor kontak siswa wajib diisi');
      }
    });

    it('should fail on invalid status enum value', () => {
      const result = createStudentSchema.safeParse({
        fullName: 'Nadia Putri',
        phone: '0812-3456-7810',
        status: 'lulus',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('updateStudentSchema', () => {
    it('should validate partial update payload including isArchived and city', () => {
      const result = updateStudentSchema.safeParse({
        status: 'Selesai',
        city: 'Malang',
        isArchived: true,
        hasPretest: true,
        recommendedHsk: 'HSK 2',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe('selesai');
        expect(result.data.isArchived).toBe(true);
      }
    });

    it('should fail when update payload is completely empty', () => {
      const result = updateStudentSchema.safeParse({});

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          'Minimal satu field harus diisi untuk pembaruan data siswa'
        );
      }
    });

    it('should fail when fullName is updated to whitespace only', () => {
      const result = updateStudentSchema.safeParse({
        fullName: '  ',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('studentQuerySchema', () => {
    it('should accept valid search, status, hasPretest, isArchived, and pagination filters', () => {
      const result = studentQuerySchema.safeParse({
        search: 'Nadia',
        status: 'Selesai',
        hasPretest: 'false',
        isArchived: 'false',
        page: '2',
        limit: '25',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.search).toBe('Nadia');
        expect(result.data.status).toBe('selesai');
        expect(result.data.hasPretest).toBe('false');
        expect(result.data.isArchived).toBe('false');
        expect(result.data.page).toBe(2);
        expect(result.data.limit).toBe(25);
      }
    });

    it('should apply pagination defaults when omitted', () => {
      const result = studentQuerySchema.safeParse({
        search: '',
        status: '',
        hasPretest: '',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.search).toBeUndefined();
        expect(result.data.status).toBeUndefined();
        expect(result.data.page).toBe(1);
        expect(result.data.limit).toBe(50);
      }
    });

    it('should fail on invalid hasPretest query value', () => {
      const result = studentQuerySchema.safeParse({
        hasPretest: 'ya',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('studentIdParamSchema', () => {
    it('should validate non-empty student id param', () => {
      const result = studentIdParamSchema.safeParse({ id: 'HX-26101' });
      expect(result.success).toBe(true);
    });

    it('should fail on whitespace id param', () => {
      const result = studentIdParamSchema.safeParse({ id: ' ' });
      expect(result.success).toBe(false);
    });
  });
});
