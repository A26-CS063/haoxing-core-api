import { describe, it, expect } from 'vitest';
import {
  generateSequentialCode,
  hasTimeOverlap,
  isValidTimeRange,
  parseTimeToMinutes,
} from '../schedule.util.js';

describe('Schedule Utilities', () => {
  describe('parseTimeToMinutes()', () => {
    it('should convert HH:mm string to total minutes', () => {
      expect(parseTimeToMinutes('08:45')).toBe(525);
      expect(parseTimeToMinutes('18:15')).toBe(1095);
    });

    it('should return -1 on invalid time format', () => {
      expect(parseTimeToMinutes('25:00')).toBe(-1);
      expect(parseTimeToMinutes('abc')).toBe(-1);
    });
  });

  describe('isValidTimeRange()', () => {
    it('should return true when startTime is strictly before endTime', () => {
      expect(isValidTimeRange('08:45', '10:15')).toBe(true);
    });

    it('should return false when startTime equals or exceeds endTime', () => {
      expect(isValidTimeRange('10:15', '10:15')).toBe(false);
      expect(isValidTimeRange('19:45', '18:15')).toBe(false);
    });
  });

  describe('hasTimeOverlap()', () => {
    it('should detect overlapping intervals', () => {
      expect(hasTimeOverlap('18:15', '19:45', '19:00', '20:30')).toBe(true);
      expect(hasTimeOverlap('08:45', '10:15', '08:45', '10:15')).toBe(true);
    });

    it('should allow adjacent back-to-back classes without overlap', () => {
      expect(hasTimeOverlap('08:45', '10:15', '10:15', '11:45')).toBe(false);
    });

    it('should return false for completely separate slots', () => {
      expect(hasTimeOverlap('08:45', '10:15', '18:15', '19:45')).toBe(false);
    });
  });

  describe('generateSequentialCode()', () => {
    it('should generate next padded code from existing IDs', () => {
      expect(generateSequentialCode(['P01', 'P23'], 'P', 2)).toBe('P24');
      expect(generateSequentialCode(['C0001', 'C0194'], 'C', 4)).toBe('C0195');
      expect(generateSequentialCode([], 'E', 5)).toBe('E00001');
    });
  });
});
