import { describe, it, expect } from 'vitest';
import {
  checkConflictQuerySchema,
  createEnrollmentSchema,
  enrollmentQuerySchema,
} from '../enrollments.schema.js';

describe('Enrollments Schema Validation', () => {
  it('should validate minimal enrollment payload with defaults', () => {
    const result = createEnrollmentSchema.safeParse({
      studentId: 'HX-26101',
      classId: 'C0001',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.learningMode).toBe('offline');
      expect(result.data.needsDorm).toBe(false);
    }
  });

  it('should fail when studentId or classId is empty', () => {
    const result = createEnrollmentSchema.safeParse({
      studentId: ' ',
      classId: '',
    });

    expect(result.success).toBe(false);
  });

  it('should validate checkConflictQuerySchema', () => {
    const valid = checkConflictQuerySchema.safeParse({
      studentId: 'S0001',
      classId: 'C0001',
    });
    expect(valid.success).toBe(true);

    const invalid = checkConflictQuerySchema.safeParse({ studentId: 'S0001' });
    expect(invalid.success).toBe(false);
  });

  it('should parse enrollmentQuerySchema defaults cleanly', () => {
    const result = enrollmentQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(50);
    }
  });
});
