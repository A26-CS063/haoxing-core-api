import { describe, it, expect } from 'vitest';
import { classQuerySchema, createClassSchema, updateClassSchema } from '../classes.schema.js';

describe('Classes Schema Validation', () => {
  it('should validate valid class schedule input', () => {
    const result = createClassSchema.safeParse({
      periodId: 'PR202612',
      programId: 'P01',
      groupName: 'A',
      teacherId: 'T03',
      room: 'Shanghai B',
      startTime: '08:45',
      endTime: '10:15',
      quotaMax: 15,
    });

    expect(result.success).toBe(true);
  });

  it('should fail when endTime is not strictly after startTime', () => {
    const result = createClassSchema.safeParse({
      periodId: 'PR202612',
      programId: 'P01',
      groupName: 'A',
      teacherId: 'T03',
      room: 'Shanghai B',
      startTime: '18:15',
      endTime: '18:15',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'Jam selesai harus lebih akhir daripada jam mulai'
      );
    }
  });

  it('should fail on invalid HH:mm format', () => {
    const result = createClassSchema.safeParse({
      periodId: 'PR202612',
      programId: 'P01',
      groupName: 'A',
      teacherId: 'T03',
      room: 'Shanghai B',
      startTime: '25:99',
      endTime: '26:30',
    });

    expect(result.success).toBe(false);
  });

  it('should reject empty update payload', () => {
    const result = updateClassSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('should apply pagination defaults in classQuerySchema', () => {
    const result = classQuerySchema.safeParse({ periodId: '' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.periodId).toBeUndefined();
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(50);
    }
  });
});
