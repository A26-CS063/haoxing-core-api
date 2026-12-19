import { prisma } from '../../config/database.js';
import { buildZipBuffer, ZipEntryInput } from '../../utils/zip.util.js';
import { escapeCsvCell } from '../finance/finance.service.js';

const DATA_LABEL = 'PRODUCTION';

function formatCsvDate(date: Date | null | undefined): string {
  if (!date) return '';
  return date.toISOString().slice(0, 10);
}

function formatCsvTimestamp(date: Date | null | undefined): string {
  if (!date) return '';
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function formatPythonBool(value: boolean): string {
  return value ? 'True' : 'False';
}

function toNumberString(value: unknown): string {
  if (value === null || value === undefined) return '0';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object' && 'toString' in value) {
    const num = Number((value as { toString: () => string }).toString());
    return Number.isFinite(num) ? String(num) : '0';
  }
  return String(value);
}

function toCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const lines = [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];
  return `${lines.join('\n')}\n`;
}

export class ExportService {
  static async generateCleanDatasetZip(): Promise<Buffer> {
    const [
      users,
      students,
      teachers,
      periods,
      programs,
      classes,
      registrations,
      registrationItems,
      enrollments,
      assessments,
      payments,
      ledger,
      refunds,
      statusHistories,
      reviews,
    ] = await Promise.all([
      prisma.user.findMany({ orderBy: { userCode: 'asc' } }),
      prisma.student.findMany({ orderBy: { studentId: 'asc' } }),
      prisma.teacher.findMany({ orderBy: { teacherId: 'asc' } }),
      prisma.period.findMany({ orderBy: { periodId: 'asc' } }),
      prisma.program.findMany({ orderBy: { programId: 'asc' } }),
      prisma.classSchedule.findMany({ orderBy: { classId: 'asc' } }),
      prisma.registration.findMany({ orderBy: { registrationId: 'asc' } }),
      prisma.registrationItem.findMany({ orderBy: { itemId: 'asc' } }),
      prisma.enrollment.findMany({ orderBy: { enrollmentId: 'asc' } }),
      prisma.assessment.findMany({ orderBy: { assessmentId: 'asc' } }),
      prisma.payment.findMany({ orderBy: { paymentId: 'asc' } }),
      prisma.ledger.findMany({ orderBy: { txId: 'asc' } }),
      prisma.refund.findMany({ orderBy: { refundId: 'asc' } }),
      prisma.statusHistory.findMany({ orderBy: { historyId: 'asc' } }),
      prisma.review.findMany({ orderBy: { reviewId: 'asc' } }),
    ]);

    const userCodeByUuid = new Map<string, string>();
    for (const u of users) {
      userCodeByUuid.set(u.userId, u.userCode ?? u.userId);
    }

    const paidByRegistration = new Map<string, number>();
    for (const p of payments) {
      const amount = Number(toNumberString(p.amountIdr));
      paidByRegistration.set(
        p.registrationId,
        (paidByRegistration.get(p.registrationId) ?? 0) + amount
      );
    }

    const monthlyLedgerMap = new Map<
      string,
      { count: number; totalMasuk: number; totalKeluar: number }
    >();
    for (const tx of ledger) {
      const month = formatCsvDate(tx.txDate).slice(0, 7);
      const amount = Number(toNumberString(tx.amountIdr));
      const entry = monthlyLedgerMap.get(month) ?? { count: 0, totalMasuk: 0, totalKeluar: 0 };
      entry.count += 1;
      if (tx.txType === 'masuk') {
        entry.totalMasuk += amount;
      } else {
        entry.totalKeluar += amount;
      }
      monthlyLedgerMap.set(month, entry);
    }

    const sortedMonths = Array.from(monthlyLedgerMap.keys()).sort();

    const entries: ZipEntryInput[] = [
      {
        name: 'clean/assessments.csv',
        content: toCsv(
          [
            'assessment_id',
            'student_id',
            'registration_id',
            'jenis_penilaian',
            'level_diminta',
            'penilai_id',
            'tanggal',
            'skor_pelafalan',
            'skor_kelancaran',
            'skor_tata_bahasa',
            'skor_kosakata',
            'skor_nada',
            'skor_komunikasi',
            'skor_total',
            'level_saran_model',
            'level_final_laoshi',
            'catatan_laoshi',
            'flag_data',
            'label_data',
          ],
          assessments.map((a) => [
            a.assessmentId,
            a.studentId,
            a.registrationId ?? '',
            a.assessmentType,
            a.requestedLevel,
            a.evaluatorId ?? '',
            formatCsvDate(a.assessmentDate),
            a.pronunciationScore.toFixed(1),
            a.fluencyScore.toFixed(1),
            a.grammarScore.toFixed(1),
            a.vocabScore.toFixed(1),
            a.toneScore.toFixed(1),
            a.communicationScore.toFixed(1),
            a.totalScore.toFixed(1),
            a.modelSuggestedLevel ?? '',
            a.finalLaoshiLevel ?? '',
            a.laoshiNotes ?? '',
            '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/classes.csv',
        content: toCsv(
          [
            'class_id',
            'period_id',
            'program_id',
            'kelompok',
            'teacher_id',
            'ruang',
            'jam_mulai',
            'jam_selesai',
            'kuota',
            'label_data',
          ],
          classes.map((c) => [
            c.classId,
            c.periodId,
            c.programId,
            c.groupName,
            c.teacherId,
            c.room,
            c.startTime,
            c.endTime,
            c.quotaMax,
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/enrollments.csv',
        content: toCsv(
          ['enrollment_id', 'registration_id', 'item_id', 'student_id', 'class_id', 'label_data'],
          enrollments.map((e) => [
            e.enrollmentId,
            e.registrationId,
            e.itemId,
            e.studentId,
            e.classId,
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/laporan_bulanan.csv',
        content: toCsv(
          ['bulan', 'jumlah_transaksi', 'total_masuk', 'total_keluar', 'saldo', 'label_data'],
          sortedMonths.map((month) => {
            const m = monthlyLedgerMap.get(month)!;
            return [
              month,
              m.count,
              m.totalMasuk,
              m.totalKeluar,
              m.totalMasuk - m.totalKeluar,
              DATA_LABEL,
            ];
          })
        ),
      },
      {
        name: 'clean/ledger.csv',
        content: toCsv(
          [
            'tx_id',
            'tanggal',
            'tipe',
            'kategori',
            'deskripsi',
            'nominal_idr',
            'payment_id',
            'label_data',
          ],
          ledger.map((l) => [
            l.txId,
            formatCsvDate(l.txDate),
            l.txType,
            l.category,
            l.description,
            toNumberString(l.amountIdr),
            l.paymentId ?? '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/payments.csv',
        content: toCsv(
          [
            'payment_id',
            'registration_id',
            'student_id',
            'tanggal_bayar',
            'jumlah_idr',
            'metode',
            'jenis',
            'diinput_oleh',
            'label_data',
          ],
          payments.map((p) => [
            p.paymentId,
            p.registrationId,
            p.studentId,
            formatCsvDate(p.paidDate),
            toNumberString(p.amountIdr),
            p.method,
            p.paymentKind,
            p.recordedBy ? (userCodeByUuid.get(p.recordedBy) ?? p.recordedBy) : '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/periods.csv',
        content: toCsv(
          ['period_id', 'bulan', 'tanggal_mulai', 'tanggal_selesai', 'batas_dp', 'label_data'],
          periods.map((p) => [
            p.periodId,
            p.month,
            formatCsvDate(p.startDate),
            formatCsvDate(p.endDate),
            formatCsvDate(p.dpDeadline),
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/programs.csv',
        content: toCsv(
          [
            'program_id',
            'nama_program',
            'jenis',
            'level_kode',
            'mode_tersedia',
            'harga_idr',
            'kuota',
            'jumlah_pertemuan',
            'butuh_pretest',
            'syarat_sertifikat_hsk',
            'komponen_paket',
            'is_aktif',
            'label_data',
          ],
          programs.map((p) => [
            p.programId,
            p.programName,
            p.programType,
            p.levelCode,
            p.availableModes,
            toNumberString(p.priceIdr),
            p.defaultQuota,
            p.sessionCount,
            formatPythonBool(p.requiresPretest),
            p.requiredHskCert ?? '',
            p.packageComponents ?? '',
            formatPythonBool(p.isActive),
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/quarantine.csv',
        content: toCsv(['tabel', 'id', 'alasan', 'data'], []),
      },
      {
        name: 'clean/refunds.csv',
        content: toCsv(
          [
            'refund_id',
            'registration_id',
            'student_id',
            'tanggal_permintaan',
            'alasan',
            'sudah_ikut_kelas',
            'dapat_dipertimbangkan',
            'catatan',
            'label_data',
          ],
          refunds.map((r) => [
            r.refundId,
            r.registrationId,
            r.studentId,
            formatCsvDate(r.requestDate),
            r.reason,
            formatPythonBool(r.hasAttendedClass),
            formatPythonBool(r.isEligible),
            r.notes ?? '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/registration_items.csv',
        content: toCsv(
          [
            'item_id',
            'registration_id',
            'program_id',
            'program_diminta_id',
            'harga_idr',
            'label_data',
          ],
          registrationItems.map((item) => [
            item.itemId,
            item.registrationId,
            item.programId,
            item.requestedProgramId,
            toNumberString(item.priceIdr),
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/registration_payment_summary.csv',
        content: toCsv(
          [
            'registration_id',
            'student_id',
            'harga_total_idr',
            'total_dibayar',
            'sisa_tagihan',
            'status_pembayaran',
            'label_data',
          ],
          registrations.map((r) => {
            const totalPrice = Number(toNumberString(r.totalPriceIdr));
            const totalPaid = paidByRegistration.get(r.registrationId) ?? 0;
            const remaining = Math.max(0, totalPrice - totalPaid);
            const paymentStatus = totalPaid >= totalPrice && totalPrice > 0 ? 'lunas' : 'belum';
            return [
              r.registrationId,
              r.studentId,
              totalPrice,
              totalPaid,
              remaining,
              paymentStatus,
              DATA_LABEL,
            ];
          })
        ),
      },
      {
        name: 'clean/registrations.csv',
        content: toCsv(
          [
            'registration_id',
            'student_id',
            'period_id',
            'tanggal_daftar',
            'jenis_siswa',
            'mode_belajar',
            'butuh_asrama',
            'status',
            'pretest_status',
            'harga_total_idr',
            'label_data',
          ],
          registrations.map((r) => [
            r.registrationId,
            r.studentId,
            r.periodId,
            formatCsvDate(r.registeredDate),
            r.studentType,
            r.learningMode,
            formatPythonBool(r.needsDorm),
            r.status,
            r.pretestStatus,
            toNumberString(r.totalPriceIdr),
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/reviews.csv',
        content: toCsv(
          [
            'review_id',
            'student_id',
            'tanggal',
            'rating',
            'teks_ulasan',
            'label_sentimen',
            'sumber_label',
            'label_data',
          ],
          reviews.map((rev) => [
            rev.reviewId,
            rev.studentId,
            formatCsvDate(rev.reviewDate),
            rev.rating,
            rev.reviewText,
            rev.sentimentLabel ?? '',
            rev.labelSource ?? '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/status_history.csv',
        content: toCsv(
          [
            'history_id',
            'registration_id',
            'student_id',
            'status_lama',
            'status_baru',
            'tahap_batal',
            'alasan_kategori',
            'alasan_catatan',
            'diubah_oleh',
            'waktu_perubahan',
            'label_data',
          ],
          statusHistories.map((h) => [
            h.historyId,
            h.registrationId,
            h.studentId,
            h.oldStatus ?? '',
            h.newStatus,
            h.cancelStage ?? '',
            h.reasonCategory ?? '',
            h.reasonNotes ?? '',
            h.changedById ? (userCodeByUuid.get(h.changedById) ?? h.changedById) : '',
            formatCsvTimestamp(h.changedAt),
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/students.csv',
        content: toCsv(
          [
            'student_id',
            'kode_siswa',
            'nama',
            'kontak',
            'alamat_kota',
            'usia',
            'sertifikat_hsk_tertinggi',
            'tanggal_daftar_pertama',
            'status',
            'is_archived',
            'catatan',
            'label_data',
          ],
          students.map((s) => [
            s.studentId,
            s.studentCode ?? '',
            s.fullName,
            s.phone,
            s.city ?? '',
            s.age ?? '',
            s.highestHskCert ?? '',
            formatCsvDate(s.registeredAt),
            s.status,
            formatPythonBool(s.isArchived),
            s.notes ?? '',
            DATA_LABEL,
          ])
        ),
      },
      {
        name: 'clean/teachers.csv',
        content: toCsv(
          ['teacher_id', 'nama', 'spesialisasi', 'label_data'],
          teachers.map((t) => [t.teacherId, t.name, t.specialization, DATA_LABEL])
        ),
      },
      {
        name: 'clean/users.csv',
        content: toCsv(
          ['user_id', 'email', 'nama', 'role', 'is_aktif', 'label_data'],
          users.map((u) => [
            u.userCode ?? u.userId,
            u.email,
            u.fullName,
            u.role,
            formatPythonBool(u.isActive),
            DATA_LABEL,
          ])
        ),
      },
    ];

    return buildZipBuffer(entries);
  }
}
