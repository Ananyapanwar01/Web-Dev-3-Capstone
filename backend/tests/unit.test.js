// Pure-logic tests: no database needed.
const { calculatePercentage, buildFilters } = require('../services/attendanceService');

describe('calculatePercentage', () => {
  test('36 of 40 classes = 90%', () => expect(calculatePercentage(36, 40)).toBe(90));
  test('0 classes = 0% (no divide-by-zero)', () => expect(calculatePercentage(0, 0)).toBe(0));
  test('rounds to 2 decimals', () => expect(calculatePercentage(2, 3)).toBe(66.67));
  test('all present = 100%', () => expect(calculatePercentage(8, 8)).toBe(100));
});

describe('buildFilters', () => {
  test('converts ids and dates', () => {
    const f = buildFilters({ courseId: '64b7f0c2a1b2c3d4e5f60718', from: '2025-01-10' });
    expect(String(f.courseId)).toBe('64b7f0c2a1b2c3d4e5f60718');
    expect(f.sessionDate.$gte.toISOString()).toBe('2025-01-10T00:00:00.000Z');
  });
});
