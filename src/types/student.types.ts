export type StudentStatusType = 'calon' | 'terdaftar' | 'aktif' | 'selesai' | 'batal';

export interface StudentFilterQuery {
  search?: string;
  status?: StudentStatusType;
  hasPretest?: string;
  isArchived?: string;
  page?: number;
  limit?: number;
}

export interface StudentResponse {
  studentId: string;
  studentCode: string | null;
  fullName: string;
  phone: string;
  city: string | null;
  age: number | null;
  highestHskCert: string | null;
  status: StudentStatusType;
  hasPretest: boolean;
  recommendedHsk: string | null;
  isArchived: boolean;
  notes: string | null;
  registeredAt: Date;
  managedById: string | null;
}

export interface StudentAssessmentSummary {
  assessmentId: string;
  assessmentType: 'pretest_wawancara' | 'nilai_akhir_kelas';
  requestedLevel: string;
  assessmentDate: Date;
  pronunciationScore: number;
  fluencyScore: number;
  grammarScore: number;
  vocabScore: number;
  toneScore: number;
  communicationScore: number;
  totalScore: number;
  modelSuggestedLevel: string | null;
  confidenceScore: number | null;
  finalLaoshiLevel: string | null;
  laoshiNotes: string | null;
  isValidated: boolean;
}

export interface StudentEnrollmentSummary {
  enrollmentId: string;
  registrationId: string;
  classId: string;
  conflictChecked: boolean;
  quotaVerified: boolean;
  enrolledAt: Date;
  classSchedule: {
    groupName: string;
    room: string;
    startTime: string;
    endTime: string;
    program: {
      programId: string;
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

export interface StudentDetailResponse extends StudentResponse {
  assessments: StudentAssessmentSummary[];
  enrolledClasses: StudentEnrollmentSummary[];
}

export interface StudentStatusSummary {
  total: number;
  calon: number;
  terdaftar: number;
  aktif: number;
  selesai: number;
  batal: number;
}

export interface StudentPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface StudentListResult {
  students: StudentResponse[];
  summary: StudentStatusSummary;
  pagination: StudentPaginationMeta;
}
