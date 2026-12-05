import { describe, it, expect } from 'vitest';
import {
  createPeriodSchema,
  createProgramSchema,
  createTeacherSchema,
  programQuerySchema,
  updatePeriodSchema,
  updateProgramSchema,
  updateTeacherSchema,
} from '../programs.schema.js';

describe('Programs Schema Validation', () => {
  it('should validate valid program payload', () => {
    const result = createProgramSchema.safeParse({
      programName: 'HSK 1',
      programType: 'HSK',
      levelCode: 'HSK 1',
      availableModes: 'online,offline',
      priceIdr: 750000,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.programType).toBe('hsk');
      expect(result.data.defaultQuota).toBe(15);
      expect(result.data.isActive).toBe(true);
    }
  });

  it('should fail on negative price or empty programName', () => {
    const result = createProgramSchema.safeParse({
      programName: '  ',
      programType: 'hsk',
      levelCode: 'HSK 1',
      availableModes: 'online',
      priceIdr: -100,
    });

    expect(result.success).toBe(false);
  });

  it('should reject empty update payload', () => {
    const result = updateProgramSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('should parse query filters cleanly', () => {
    const result = programQuerySchema.safeParse({
      programType: 'SHUO',
      isActive: 'true',
      requiresPretest: 'false',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.programType).toBe('shuo');
      expect(result.data.isActive).toBe('true');
    }
  });

  it('should validate Teacher create and update schemas', () => {
    expect(
      createTeacherSchema.safeParse({
        name: 'Lin Laoshi',
        specialization: 'HSK 4, Shuo 3',
      }).success
    ).toBe(true);

    expect(createTeacherSchema.safeParse({ name: ' ', specialization: '' }).success).toBe(false);
    expect(updateTeacherSchema.safeParse({}).success).toBe(false);
    expect(updateTeacherSchema.safeParse({ specialization: 'HSK 5' }).success).toBe(true);
  });

  it('should validate Period create and update schemas including date ordering', () => {
    const validPeriod = createPeriodSchema.safeParse({
      month: '2027-01',
      startDate: '2027-01-11',
      endDate: '2027-02-05',
      dpDeadline: '2027-01-09',
    });
    expect(validPeriod.success).toBe(true);

    expect(
      createPeriodSchema.safeParse({
        month: '2027-13',
        startDate: '2027-01-11',
        endDate: '2027-02-05',
        dpDeadline: '2027-01-09',
      }).success
    ).toBe(false);

    expect(
      createPeriodSchema.safeParse({
        month: '2027-01',
        startDate: '2027-02-10',
        endDate: '2027-02-05',
        dpDeadline: '2027-01-09',
      }).success
    ).toBe(false);

    expect(
      createPeriodSchema.safeParse({
        month: '2027-01',
        startDate: '2027-01-11',
        endDate: '2027-02-05',
        dpDeadline: '2027-02-10',
      }).success
    ).toBe(false);

    expect(updatePeriodSchema.safeParse({}).success).toBe(false);
    expect(updatePeriodSchema.safeParse({ dpDeadline: '2027-01-10' }).success).toBe(true);
  });
});
