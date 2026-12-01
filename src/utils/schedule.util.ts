const TIME_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(timeStr: string): number {
  const match = TIME_REGEX.exec(timeStr.trim());
  if (!match) {
    return -1;
  }

  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  return hours * 60 + minutes;
}

export function isValidTimeRange(startTime: string, endTime: string): boolean {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);

  if (startMinutes < 0 || endMinutes < 0) {
    return false;
  }

  return startMinutes < endMinutes;
}

export function hasTimeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = parseTimeToMinutes(startA);
  const eA = parseTimeToMinutes(endA);
  const sB = parseTimeToMinutes(startB);
  const eB = parseTimeToMinutes(endB);

  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) {
    return false;
  }

  return sA < eB && sB < eA;
}

export function generateSequentialCode(
  existingIds: string[],
  prefix: string,
  padLength: number,
  baseStart = 0
): string {
  let maxNumber = baseStart;

  for (const id of existingIds) {
    if (!id.startsWith(prefix)) {
      continue;
    }
    const numericPart = Number.parseInt(id.slice(prefix.length), 10);
    if (!Number.isNaN(numericPart) && numericPart > maxNumber) {
      maxNumber = numericPart;
    }
  }

  return `${prefix}${String(maxNumber + 1).padStart(padLength, '0')}`;
}
