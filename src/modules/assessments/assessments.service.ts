import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import {
  AiPredictionResult,
  AssessmentListResponse,
  AssessmentResponse,
  AssessmentTrack,
  AssessmentTypeValue,
  RubricScoresPayload,
  SaveAssessmentResult,
} from '../../types/assessment.types.js';
import { generateSequentialCode } from '../../utils/schedule.util.js';
import { StudentService } from '../students/students.service.js';
import { AssessmentAiClient, calculateAverageRubricScore } from './assessments.ai-client.js';
import {
  AssessmentQueryInput,
  CreateAssessmentInput,
  normalizeRequestedLevelLabel,
  parseShuoLevelNumber,
  UpdateAssessmentInput,
} from './assessments.schema.js';

export class AssessmentServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AssessmentServiceError';
  }
}

interface AssessmentRow {
  assessmentId: string;
  studentId: string;
  registrationId: string | null;
  assessmentType: string;
  requestedLevel: string;
  evaluatorId: string | null;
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
  student?: { fullName: string; studentCode: string | null } | null;
  evaluator?: { name: string } | null;
}

function mapAssessment(row: AssessmentRow): AssessmentResponse {
  return {
    assessmentId: row.assessmentId,
    studentId: row.studentId,
    studentName: row.student?.fullName ?? null,
    studentCode: row.student?.studentCode ?? null,
    registrationId: row.registrationId,
    assessmentType: row.assessmentType as AssessmentTypeValue,
    requestedLevel: row.requestedLevel,
    evaluatorId: row.evaluatorId,
    evaluatorName: row.evaluator?.name ?? null,
    assessmentDate: row.assessmentDate.toISOString().slice(0, 10),
    pronunciationScore: row.pronunciationScore,
    fluencyScore: row.fluencyScore,
    grammarScore: row.grammarScore,
    vocabScore: row.vocabScore,
    toneScore: row.toneScore,
    communicationScore: row.communicationScore,
    totalScore: row.totalScore,
    modelSuggestedLevel: row.modelSuggestedLevel,
    confidenceScore: row.confidenceScore,
    finalLaoshiLevel: row.finalLaoshiLevel,
    laoshiNotes: row.laoshiNotes,
    isValidated: row.isValidated,
  };
}

function inferTrack(
  explicitTrack: AssessmentTrack | undefined,
  requestedLevel: string | number | undefined
): AssessmentTrack {
  if (explicitTrack) {
    return explicitTrack;
  }
  if (parseShuoLevelNumber(requestedLevel) !== null) {
    return 'shuo';
  }
  if (typeof requestedLevel === 'string' && requestedLevel.toLowerCase().includes('hsk')) {
    return 'hsk';
  }
  return 'shuo';
}

export class AssessmentsService {
  static async getAllAssessments(query: AssessmentQueryInput): Promise<AssessmentListResponse> {
    const where: Prisma.AssessmentWhereInput = {};

    if (query.search) {
      where.OR = [
        { assessmentId: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { requestedLevel: { contains: query.search, mode: 'insensitive' } },
        { modelSuggestedLevel: { contains: query.search, mode: 'insensitive' } },
        { finalLaoshiLevel: { contains: query.search, mode: 'insensitive' } },
        { student: { fullName: { contains: query.search, mode: 'insensitive' } } },
        { student: { studentCode: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    if (query.studentId) {
      where.studentId = query.studentId;
    }

    if (query.registrationId) {
      where.registrationId = query.registrationId;
    }

    if (query.assessmentType) {
      where.assessmentType = query.assessmentType;
    }

    if (query.evaluatorId) {
      where.evaluatorId = query.evaluatorId;
    }

    if (query.isValidated !== undefined) {
      where.isValidated = query.isValidated === 'true';
    }

    const skip = (query.page - 1) * query.limit;

    const [total, validatedCount, rows] = await Promise.all([
      prisma.assessment.count({ where }),
      prisma.assessment.count({ where: { ...where, isValidated: true } }),
      prisma.assessment.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ assessmentDate: 'desc' }, { assessmentId: 'desc' }],
        include: {
          student: { select: { fullName: true, studentCode: true } },
          evaluator: { select: { name: true } },
        },
      }),
    ]);

    return {
      assessments: rows.map((row) => mapAssessment(row)),
      summary: {
        total,
        validatedCount,
        pendingValidationCount: total - validatedCount,
      },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getAssessmentById(assessmentId: string): Promise<AssessmentResponse | null> {
    const row = await prisma.assessment.findUnique({
      where: { assessmentId },
      include: {
        student: { select: { fullName: true, studentCode: true } },
        evaluator: { select: { name: true } },
      },
    });
    return row ? mapAssessment(row) : null;
  }

  static async createAssessment(
    input: CreateAssessmentInput,
    adminUserId: string
  ): Promise<SaveAssessmentResult> {
    const track = inferTrack(input.track, input.requestedLevel);
    const rubricScores: RubricScoresPayload = {
      pronunciationScore: input.pronunciationScore,
      fluencyScore: input.fluencyScore,
      grammarScore: input.grammarScore,
      vocabScore: input.vocabScore,
      toneScore: input.toneScore,
      communicationScore: input.communicationScore,
    };

    const shouldCallAi =
      !input.skipAi &&
      (input.modelSuggestedLevel === undefined || input.modelSuggestedLevel === null);

    let aiEvaluation: AiPredictionResult;
    if (shouldCallAi) {
      aiEvaluation =
        track === 'shuo'
          ? await AssessmentAiClient.predictShuo(input.requestedLevel ?? 1, rubricScores)
          : await AssessmentAiClient.predictHsk(rubricScores);
    } else {
      const avgScore = calculateAverageRubricScore(rubricScores);
      aiEvaluation = {
        track,
        modelSuggestedLevel: input.modelSuggestedLevel ?? '',
        confidenceScore: input.confidenceScore ?? null,
        totalScore: input.totalScore ?? avgScore,
        probabilitas: {},
        kategori: '',
        catatan: 'Evaluasi AI dilewati karena nilai saran sudah diberikan.',
        model: 'Manual / Pre-evaluated',
        aiStatus: 'skipped',
        aiMessage: 'Evaluasi otomatis AI dilewati.',
      };
    }

    const normalizedRequestedLevel =
      input.requestedLevel !== undefined
        ? normalizeRequestedLevelLabel(input.requestedLevel, track)
        : aiEvaluation.modelSuggestedLevel || 'HSK';

    const resolvedModelLevel =
      input.modelSuggestedLevel !== undefined
        ? input.modelSuggestedLevel
        : aiEvaluation.modelSuggestedLevel || null;

    const resolvedConfidence =
      input.confidenceScore !== undefined ? input.confidenceScore : aiEvaluation.confidenceScore;

    const resolvedTotalScore =
      input.totalScore !== undefined ? input.totalScore : aiEvaluation.totalScore;

    const resolvedFinalLevel = input.finalLaoshiLevel !== undefined ? input.finalLaoshiLevel : null;
    const resolvedIsValidated =
      input.isValidated !== undefined ? input.isValidated : Boolean(resolvedFinalLevel);

    const savedAssessment = await prisma.$transaction(async (tx) => {
      let resolvedStudentId: string;

      if (input.studentId) {
        const studentRecord = await tx.student.findFirst({
          where: {
            OR: [{ studentId: input.studentId }, { studentCode: input.studentId }],
          },
          select: { studentId: true },
        });
        if (!studentRecord) {
          throw new AssessmentServiceError(404, 'Data siswa tidak ditemukan');
        }
        resolvedStudentId = studentRecord.studentId;
      } else if (input.newStudent) {
        const { studentId, studentCode } = await StudentService.generateNextStudentIdentifiers(tx);
        const createdStudent = await tx.student.create({
          data: {
            studentId,
            studentCode,
            fullName: input.newStudent.fullName,
            phone: input.newStudent.phone,
            city: input.newStudent.city ?? null,
            age: input.newStudent.age ?? null,
            highestHskCert: input.newStudent.highestHskCert ?? null,
            status: 'calon',
            hasPretest: resolvedIsValidated && Boolean(resolvedFinalLevel),
            recommendedHsk:
              resolvedIsValidated && resolvedFinalLevel
                ? resolvedFinalLevel
                : 'Belum ditentukan (Wajib Pre-Test)',
            notes: input.newStudent.notes ?? null,
            managedById: adminUserId,
          },
          select: { studentId: true },
        });
        resolvedStudentId = createdStudent.studentId;
      } else {
        throw new AssessmentServiceError(400, 'Identitas siswa wajib disediakan');
      }

      if (input.registrationId) {
        const registration = await tx.registration.findUnique({
          where: { registrationId: input.registrationId },
          select: { registrationId: true, studentId: true },
        });
        if (!registration) {
          throw new AssessmentServiceError(404, 'Data registrasi siswa tidak ditemukan');
        }
        if (registration.studentId !== resolvedStudentId) {
          throw new AssessmentServiceError(400, 'ID registrasi bukan milik siswa tersebut');
        }
      }

      if (input.evaluatorId) {
        const teacher = await tx.teacher.findUnique({
          where: { teacherId: input.evaluatorId },
          select: { teacherId: true },
        });
        if (!teacher) {
          throw new AssessmentServiceError(404, 'Data pengajar/penilai tidak ditemukan');
        }
      }

      const existingAssessments = await tx.assessment.findMany({
        select: { assessmentId: true },
      });
      const assessmentId = generateSequentialCode(
        existingAssessments.map((item) => item.assessmentId),
        'A',
        4
      );

      const created = await tx.assessment.create({
        data: {
          assessmentId,
          studentId: resolvedStudentId,
          registrationId: input.registrationId ?? null,
          assessmentType: input.assessmentType,
          requestedLevel: normalizedRequestedLevel,
          evaluatorId: input.evaluatorId ?? null,
          assessmentDate: input.assessmentDate
            ? new Date(`${input.assessmentDate}T00:00:00.000Z`)
            : new Date(),
          ...rubricScores,
          totalScore: resolvedTotalScore,
          modelSuggestedLevel: resolvedModelLevel,
          confidenceScore: resolvedConfidence,
          finalLaoshiLevel: resolvedFinalLevel,
          laoshiNotes: input.laoshiNotes ?? null,
          isValidated: resolvedIsValidated,
        },
        include: {
          student: { select: { fullName: true, studentCode: true } },
          evaluator: { select: { name: true } },
        },
      });

      if (resolvedIsValidated && resolvedFinalLevel && input.studentId) {
        await tx.student.update({
          where: { studentId: resolvedStudentId },
          data: {
            hasPretest: true,
            recommendedHsk: resolvedFinalLevel,
          },
        });
      }

      if (resolvedIsValidated && input.registrationId) {
        await tx.registration.update({
          where: { registrationId: input.registrationId },
          data: { pretestStatus: 'sudah' },
        });
      }

      return mapAssessment(created);
    });

    return {
      assessment: savedAssessment,
      aiEvaluation,
    };
  }

  static async updateAssessment(
    assessmentId: string,
    input: UpdateAssessmentInput
  ): Promise<SaveAssessmentResult | null> {
    const existing = await prisma.assessment.findUnique({
      where: { assessmentId },
    });

    if (!existing) {
      return null;
    }

    if (input.evaluatorId) {
      const teacher = await prisma.teacher.findUnique({
        where: { teacherId: input.evaluatorId },
        select: { teacherId: true },
      });
      if (!teacher) {
        throw new AssessmentServiceError(404, 'Data pengajar/penilai tidak ditemukan');
      }
    }

    const mergedScores: RubricScoresPayload = {
      pronunciationScore: input.pronunciationScore ?? existing.pronunciationScore,
      fluencyScore: input.fluencyScore ?? existing.fluencyScore,
      grammarScore: input.grammarScore ?? existing.grammarScore,
      vocabScore: input.vocabScore ?? existing.vocabScore,
      toneScore: input.toneScore ?? existing.toneScore,
      communicationScore: input.communicationScore ?? existing.communicationScore,
    };

    const effectiveRequestedLevel = input.requestedLevel ?? existing.requestedLevel;
    const track = inferTrack(input.track, effectiveRequestedLevel);

    let aiEvaluation: AiPredictionResult;
    if (input.reEvaluateAi) {
      aiEvaluation =
        track === 'shuo'
          ? await AssessmentAiClient.predictShuo(effectiveRequestedLevel, mergedScores)
          : await AssessmentAiClient.predictHsk(mergedScores);
    } else {
      const fallbackScore = calculateAverageRubricScore(mergedScores);
      aiEvaluation = {
        track,
        modelSuggestedLevel: input.modelSuggestedLevel ?? existing.modelSuggestedLevel ?? '',
        confidenceScore: input.confidenceScore ?? existing.confidenceScore ?? null,
        totalScore: input.totalScore ?? fallbackScore,
        probabilitas: {},
        kategori: '',
        catatan: 'Pembaruan manual oleh Admin/Laoshi.',
        model: 'Manual Update',
        aiStatus: 'skipped',
        aiMessage: 'Re-evaluasi AI tidak dijalankan.',
      };
    }

    const scoresWereUpdated =
      input.pronunciationScore !== undefined ||
      input.fluencyScore !== undefined ||
      input.grammarScore !== undefined ||
      input.vocabScore !== undefined ||
      input.toneScore !== undefined ||
      input.communicationScore !== undefined;

    const nextTotalScore =
      input.totalScore !== undefined
        ? input.totalScore
        : input.reEvaluateAi || scoresWereUpdated
          ? aiEvaluation.totalScore
          : existing.totalScore;

    const nextModelLevel =
      input.modelSuggestedLevel !== undefined
        ? input.modelSuggestedLevel
        : input.reEvaluateAi
          ? aiEvaluation.modelSuggestedLevel
          : existing.modelSuggestedLevel;

    const nextConfidence =
      input.confidenceScore !== undefined
        ? input.confidenceScore
        : input.reEvaluateAi
          ? aiEvaluation.confidenceScore
          : existing.confidenceScore;

    const nextFinalLevel =
      input.finalLaoshiLevel !== undefined ? input.finalLaoshiLevel : existing.finalLaoshiLevel;
    const nextIsValidated =
      input.isValidated !== undefined
        ? input.isValidated
        : input.finalLaoshiLevel !== undefined
          ? Boolean(input.finalLaoshiLevel)
          : existing.isValidated;

    const updatedAssessment = await prisma.$transaction(async (tx) => {
      const updated = await tx.assessment.update({
        where: { assessmentId },
        data: {
          ...(input.requestedLevel !== undefined
            ? { requestedLevel: normalizeRequestedLevelLabel(input.requestedLevel, track) }
            : {}),
          ...(input.evaluatorId !== undefined ? { evaluatorId: input.evaluatorId } : {}),
          ...(input.assessmentDate !== undefined
            ? { assessmentDate: new Date(`${input.assessmentDate}T00:00:00.000Z`) }
            : {}),
          ...mergedScores,
          totalScore: nextTotalScore,
          modelSuggestedLevel: nextModelLevel,
          confidenceScore: nextConfidence,
          finalLaoshiLevel: nextFinalLevel,
          ...(input.laoshiNotes !== undefined ? { laoshiNotes: input.laoshiNotes } : {}),
          isValidated: nextIsValidated,
        },
        include: {
          student: { select: { fullName: true, studentCode: true } },
          evaluator: { select: { name: true } },
        },
      });

      if (nextIsValidated && nextFinalLevel) {
        await tx.student.update({
          where: { studentId: existing.studentId },
          data: {
            hasPretest: true,
            recommendedHsk: nextFinalLevel,
          },
        });

        if (existing.registrationId) {
          await tx.registration.update({
            where: { registrationId: existing.registrationId },
            data: { pretestStatus: 'sudah' },
          });
        }
      }

      return mapAssessment(updated);
    });

    return {
      assessment: updatedAssessment,
      aiEvaluation,
    };
  }

  static async deleteAssessment(assessmentId: string): Promise<AssessmentResponse | null> {
    const existing = await prisma.assessment.findUnique({
      where: { assessmentId },
      include: {
        student: { select: { fullName: true, studentCode: true } },
        evaluator: { select: { name: true } },
      },
    });

    if (!existing) {
      return null;
    }

    await prisma.assessment.delete({ where: { assessmentId } });
    return mapAssessment(existing);
  }
}
