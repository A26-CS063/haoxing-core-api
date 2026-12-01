import { describe, it, expect } from 'vitest';
import {
  createProgramSchema,
  programQuerySchema,
  updateProgramSchema,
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
});
