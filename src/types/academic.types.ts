export interface ProgramResponse {
  programId: string;
  programName: string;
  programType: string;
  levelCode: string;
  availableModes: string;
  priceIdr: string;
  defaultQuota: number;
  sessionCount: number;
  requiresPretest: boolean;
  requiredHskCert: string | null;
  packageComponents: string | null;
  isActive: boolean;
}

export interface TeacherResponse {
  teacherId: string;
  name: string;
  specialization: string;
}

export interface PeriodResponse {
  periodId: string;
  month: string;
  startDate: Date;
  endDate: Date;
  dpDeadline: Date;
}

export interface ClassScheduleSummary {
  classId: string;
  periodId: string;
  programId: string;
  groupName: string;
  teacherId: string;
  room: string;
  startTime: string;
  endTime: string;
  quotaMax: number;
  enrolledCount: number;
  remainingQuota: number;
  isFull: boolean;
  program: {
    programId: string;
    programName: string;
    programType: string;
    levelCode: string;
    priceIdr: string;
    availableModes: string;
    requiresPretest: boolean;
  };
  teacher: {
    teacherId: string;
    name: string;
    specialization: string;
  };
  period: {
    periodId: string;
    month: string;
    startDate: Date;
    endDate: Date;
  };
}

export interface ClassEnrolledStudentSummary {
  enrollmentId: string;
  studentId: string;
  studentCode: string | null;
  fullName: string;
  status: string;
  enrolledAt: Date;
}

export interface ClassScheduleDetail extends ClassScheduleSummary {
  enrollments: ClassEnrolledStudentSummary[];
}

export interface ScheduleConflictDetail {
  conflictType:
    | 'quota_full'
    | 'duplicate_enrollment'
    | 'student_schedule'
    | 'teacher_schedule'
    | 'room_schedule';
  conflictingClassId?: string;
  conflictingProgramName?: string;
  conflictingTime?: string;
  message: string;
}

export interface EnrollmentCheckResult {
  eligible: boolean;
  studentId: string;
  classId: string;
  quotaMax: number;
  enrolledCount: number;
  remainingQuota: number;
  conflicts: ScheduleConflictDetail[];
  warnings: string[];
}

export interface EnrollmentResult {
  enrollmentId: string;
  registrationId: string;
  itemId: string;
  studentId: string;
  classId: string;
  conflictChecked: boolean;
  quotaVerified: boolean;
  enrolledAt: Date;
  warnings: string[];
  classSchedule: {
    classId: string;
    groupName: string;
    room: string;
    startTime: string;
    endTime: string;
    program: {
      programName: string;
      levelCode: string;
    };
    teacher: {
      name: string;
    };
    period: {
      month: string;
    };
  };
}
