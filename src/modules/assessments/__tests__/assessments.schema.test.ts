import { describe, expect, it } from 'vitest';
import {
  assessmentIdParamSchema,
  assessmentQuerySchema,
  createAssessmentSchema,
  normalizeRequestedLevelLabel,
  parseShuoLevelNumber,
  predictHskSchema,
  predictLevelSchema,
  updateAssessmentSchema,
} from '../assessments.schema.js';

describe('Assessments Zod Schemas', () => {
  describe('Shuo level helpers', () => {
    it('parseShuoLevelNumber should accept numbers 1..5 and "Shuo X" strings', () => {
      expect(parseShuoLevelNumber(1)).toBe(1);
      expect(parseShuoLevelNumber(5)).toBe(5);
      expect(parseShuoLevelNumber('3')).toBe(3);
      expect(parseShuoLevelNumber('Shuo 4')).toBe(4);
      expect(parseShuoLevelNumber('shuo2')).toBe(2);
      expect(parseShuoLevelNumber(0)).toBeNull();
      expect(parseShuoLevelNumber(6)).toBeNull();
      expect(parseShuoLevelNumber('HSK 2')).toBeNull();
      expect(parseShuoLevelNumber(undefined)).toBeNull();
    });

    it('normalizeRequestedLevelLabel should format Shuo and HSK labels properly', () => {
      expect(normalizeRequestedLevelLabel(3, 'shuo')).toBe('Shuo 3');
      expect(normalizeRequestedLevelLabel('shuo 2', 'shuo')).toBe('Shuo 2');
      expect(normalizeRequestedLevelLabel(2, 'hsk')).toBe('HSK 2');
      expect(normalizeRequestedLevelLabel('HSK 3', 'hsk')).toBe('HSK 3');
      expect(normalizeRequestedLevelLabel('', 'hsk')).toBe('HSK');
      expect(normalizeRequestedLevelLabel(undefined, 'shuo')).toBe('Shuo 1');
    });
  });

  describe('predictLevelSchema (Shuo 1-5)', () => {
    it('should accept Data Science snake_case fields and string numeric scores', () => {
      const parsed = predictLevelSchema.safeParse({
        level_diminta: 3,
        pelafalan: '85',
        kelancaran: 80,
        tata_bahasa: 78,
        kosakata: 82,
        nada: 84,
        komunikasi: 88,
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.requestedLevel).toBe(3);
        expect(parsed.data.pronunciationScore).toBe(85);
        expect(parsed.data.communicationScore).toBe(88);
      }
    });

    it('should accept camelCase fields and "Shuo X" strings, and reject out-of-range values', () => {
      const valid = predictLevelSchema.safeParse({
        requestedLevel: 'Shuo 4',
        pronunciationScore: 90,
        fluencyScore: 88,
        grammarScore: 86,
        vocabScore: 84,
        toneScore: 85,
        communicationScore: 89,
      });
      expect(valid.success).toBe(true);

      const invalidLevel = predictLevelSchema.safeParse({
        level_diminta: 6,
        pelafalan: 80,
        kelancaran: 80,
        tata_bahasa: 80,
        kosakata: 80,
        nada: 80,
        komunikasi: 80,
      });
      expect(invalidLevel.success).toBe(false);

      const invalidScore = predictLevelSchema.safeParse({
        level_diminta: 2,
        pelafalan: 105,
        kelancaran: 80,
        tata_bahasa: 80,
        kosakata: 80,
        nada: 80,
        komunikasi: 80,
      });
      expect(invalidScore.success).toBe(false);
    });
  });

  describe('predictHskSchema', () => {
    it('should accept 6 rubric scores without requestedLevel', () => {
      const parsed = predictHskSchema.safeParse({
        pelafalan: 75,
        kelancaran: 70,
        tata_bahasa: 68,
        kosakata: 72,
        nada: 74,
        komunikasi: 76,
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.pronunciationScore).toBe(75);
        expect(parsed.data.grammarScore).toBe(68);
      }
    });

    it('should reject negative scores or missing components', () => {
      const negative = predictHskSchema.safeParse({
        pelafalan: -1,
        kelancaran: 70,
        tata_bahasa: 68,
        kosakata: 72,
        nada: 74,
        komunikasi: 76,
      });
      expect(negative.success).toBe(false);
    });
  });

  describe('createAssessmentSchema & updateAssessmentSchema', () => {
    const baseScores = {
      pronunciationScore: 85,
      fluencyScore: 82,
      grammarScore: 80,
      vocabScore: 84,
      toneScore: 83,
      communicationScore: 86,
    };

    it('should accept existing studentId or newStudent onboarding, and reject missing/both', () => {
      const withStudentId = createAssessmentSchema.safeParse({
        studentId: 'HX-26001',
        requestedLevel: 'Shuo 3',
        ...baseScores,
      });
      expect(withStudentId.success).toBe(true);

      const withNewStudent = createAssessmentSchema.safeParse({
        newStudent: {
          fullName: 'Budi Santoso',
          phone: '08123456789',
          city: 'Surabaya',
          age: 20,
        },
        track: 'hsk',
        ...baseScores,
      });
      expect(withNewStudent.success).toBe(true);

      const missingStudent = createAssessmentSchema.safeParse({
        requestedLevel: 'Shuo 2',
        ...baseScores,
      });
      expect(missingStudent.success).toBe(false);

      const bothStudents = createAssessmentSchema.safeParse({
        studentId: 'HX-26001',
        newStudent: { fullName: 'Budi', phone: '08123' },
        requestedLevel: 'Shuo 2',
        ...baseScores,
      });
      expect(bothStudents.success).toBe(false);

      const invalidShuoRequested = createAssessmentSchema.safeParse({
        studentId: 'HX-26001',
        track: 'shuo',
        requestedLevel: 'Shuo 9',
        ...baseScores,
      });
      expect(invalidShuoRequested.success).toBe(false);
    });

    it('should validate assessmentDate and reject empty update payloads', () => {
      const badDate = createAssessmentSchema.safeParse({
        studentId: 'HX-26001',
        requestedLevel: 'Shuo 2',
        assessmentDate: '2026-02-31',
        ...baseScores,
      });
      expect(badDate.success).toBe(false);

      const emptyUpdate = updateAssessmentSchema.safeParse({});
      expect(emptyUpdate.success).toBe(false);

      const validUpdate = updateAssessmentSchema.safeParse({
        finalLaoshiLevel: 'Shuo 4',
        isValidated: true,
        laoshiNotes: 'Override laoshi',
      });
      expect(validUpdate.success).toBe(true);

      const unvalidateOnly = updateAssessmentSchema.safeParse({
        isValidated: false,
      });
      expect(unvalidateOnly.success).toBe(true);
      if (unvalidateOnly.success) {
        expect(unvalidateOnly.data.isValidated).toBe(false);
      }
    });
  });

  describe('assessmentQuerySchema & assessmentIdParamSchema', () => {
    it('should apply pagination defaults and validate filter enums', () => {
      const defaults = assessmentQuerySchema.safeParse({});
      expect(defaults.success).toBe(true);
      if (defaults.success) {
        expect(defaults.data.page).toBe(1);
        expect(defaults.data.limit).toBe(50);
      }

      const validFilter = assessmentQuerySchema.safeParse({
        assessmentType: 'pretest_wawancara',
        isValidated: 'true',
        page: '2',
        limit: '25',
      });
      expect(validFilter.success).toBe(true);

      const badBoolean = assessmentQuerySchema.safeParse({ isValidated: 'ya' });
      expect(badBoolean.success).toBe(false);

      const badId = assessmentIdParamSchema.safeParse({ id: '   ' });
      expect(badId.success).toBe(false);
    });
  });
});
