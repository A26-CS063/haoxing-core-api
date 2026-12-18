import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { prisma } from '../src/config/database.js';
import {
  AssessmentType,
  LearningMode,
  LedgerCategory,
  PaymentKind,
  PaymentMethod,
  PretestStatus,
  ReviewSentiment,
  StudentStatus,
  StudentType,
  TransactionType,
} from '../generated/prisma/client.js';

type CsvRow = Record<string, string>;

function parseCsvFile(filePath: string): CsvRow[] {
  const text = fs.readFileSync(filePath, 'utf8').trim();
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') {
        i++;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  if (rows.length === 0) {
    return [];
  }

  const headers = rows[0];
  return rows.slice(1).map((cols) => {
    const record: CsvRow = {};
    headers.forEach((header, idx) => {
      record[header] = cols[idx] ?? '';
    });
    return record;
  });
}

function parseDateValue(raw: string): Date {
  const trimmed = raw.trim();
  if (!trimmed) {
    return new Date();
  }

  // Handle M/D/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [month, day, year] = trimmed.split('/').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  // Handle YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  // Handle YYYY-MM-DD HH:mm:ss
  const normalized = trimmed.includes(' ') ? trimmed.replace(' ', 'T') + 'Z' : trimmed;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isNaN(num)) {
      return Math.round(num).toString();
    }
  }
  return trimmed;
}

function parseBool(raw: string): boolean {
  return raw.trim().toLowerCase() === 'true';
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number.parseInt(trimmed, 10);
  return Number.isNaN(num) ? null : num;
}

function parseFloatStrict(raw: string, fallback = 0): number {
  const num = Number.parseFloat(raw.trim());
  return Number.isNaN(num) ? fallback : num;
}

async function main() {
  console.log('[SEED] Starting database seeding process...');

  // 1. Clean existing records in child-to-parent dependency order
  await prisma.landingContent.deleteMany();
  await prisma.review.deleteMany();
  await prisma.statusHistory.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.ledger.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.registrationItem.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.classSchedule.deleteMany();
  await prisma.program.deleteMany();
  await prisma.period.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.student.deleteMany();
  await prisma.user.deleteMany();

  // 2. Seed Users (Admin & Owner accounts)
  const hashedPassword = await bcrypt.hash('haoxing2026', 10);

  const adminUser = await prisma.user.create({
    data: {
      userCode: 'U01',
      fullName: 'Administrator Haoxing',
      email: 'admin@haoxing.id',
      passwordHash: hashedPassword,
      role: 'admin',
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      userCode: 'U02',
      fullName: 'Admin Operasional Dua',
      email: 'admin2@haoxing.id',
      passwordHash: hashedPassword,
      role: 'admin',
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      userCode: 'U03',
      fullName: 'Pemilik Haoxing',
      email: 'pemilik@haoxing.id',
      passwordHash: hashedPassword,
      role: 'pemilik',
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      userCode: 'U04',
      fullName: 'Laoshi Haoxing',
      email: 'laoshi@haoxing.id',
      passwordHash: hashedPassword,
      role: 'laoshi',
      isActive: true,
    },
  });

  console.log('[SEED] Default Admin, Owner, and Laoshi accounts created successfully.');

  // 3. Seed Initial Landing Page CMS Sections
  await prisma.landingContent.createMany({
    data: [
      {
        sectionKey: 'hero',
        title: 'Kuasai Bahasa Mandarin Lebih Terarah di Haoxing Mandarin Center',
        subtitle:
          'Program Offline di Pare, Kelas Online Interaktif, dan Paket Intensif HSK 1 hingga HSK 4',
        bodyText:
          'Belajar bahasa Mandarin dengan kurikulum terstruktur, penempatan level berbasis evaluasi wawancara, dan pengajar berpengalaman.',
        imageUrl: '/assets/banners/hero-haoxing.png',
        isPublished: true,
        updatedById: adminUser.userId,
      },
      {
        sectionKey: 'about',
        title: 'Tentang Haoxing Mandarin Center',
        subtitle: 'Lembaga Kursus Bahasa Mandarin Terpercaya di Kampung Inggris Pare',
        bodyText:
          'Haoxing Mandarin Center menghadirkan metode belajar hybrid yang fokus pada pelafalan, tata bahasa, percakapan (Shuo), dan persiapan sertifikasi resmi HSK.',
        imageUrl: '/assets/banners/about-haoxing.png',
        isPublished: true,
        updatedById: adminUser.userId,
      },
      {
        sectionKey: 'contact',
        title: 'Kontak & Pendaftaran',
        subtitle: 'Konsultasikan kebutuhan kelas atau jadwal pre-test Anda bersama tim Admin kami',
        bodyText:
          'Alamat: Jl. Anyelir No. 12, Tulungrejo, Pare, Kediri | Jam Operasional: Senin - Sabtu 08:00 - 17:00 WIB | WhatsApp Admin: 0812-3456-7890',
        imageUrl: null,
        isPublished: true,
        updatedById: adminUser.userId,
      },
    ],
  });

  console.log('[SEED] Default Landing Page CMS sections created successfully.');

  const dataDir = path.resolve(process.cwd(), 'data');
  const hasDsDatasets = fs.existsSync(path.join(dataDir, 'students.csv'));

  if (!hasDsDatasets) {
    console.log('[SEED] DS CSV datasets not found in data/. Seeding minimal fallback records...');
    await prisma.student.create({
      data: {
        studentId: 'HX-26101',
        studentCode: 'HX-2026-0001',
        fullName: 'Nadia Putri Maharani',
        phone: '0812-3456-7810',
        city: 'Surabaya',
        age: 22,
        status: 'calon',
        hasPretest: false,
        recommendedHsk: 'Belum ditentukan (Wajib Pre-Test)',
        managedById: adminUser.userId,
      },
    });
    console.log('[SEED] Fallback seeding completed.');
    return;
  }

  // 4. Seed Reference Catalogs from DS CSVs
  const teachersRows = parseCsvFile(path.join(dataDir, 'teachers.csv'));
  await prisma.teacher.createMany({
    data: teachersRows.map((r) => ({
      teacherId: r.teacher_id,
      name: r.nama,
      specialization: r.spesialisasi,
    })),
  });
  console.log(`[SEED] Imported ${teachersRows.length} teachers.`);

  const periodsRows = parseCsvFile(path.join(dataDir, 'periods.csv'));
  await prisma.period.createMany({
    data: periodsRows.map((r) => ({
      periodId: r.period_id,
      month: r.bulan,
      startDate: parseDateValue(r.tanggal_mulai),
      endDate: parseDateValue(r.tanggal_selesai),
      dpDeadline: parseDateValue(r.batas_dp),
    })),
  });
  console.log(`[SEED] Imported ${periodsRows.length} periods.`);

  const programsRows = parseCsvFile(path.join(dataDir, 'programs.csv'));
  await prisma.program.createMany({
    data: programsRows.map((r) => ({
      programId: r.program_id,
      programName: r.nama_program,
      programType: r.jenis,
      levelCode: r.level_kode,
      availableModes: r.mode_tersedia,
      priceIdr: parseFloatStrict(r.harga_idr),
      defaultQuota: Number.parseInt(r.kuota, 10) || 15,
      sessionCount: Number.parseInt(r.jumlah_pertemuan, 10) || 20,
      requiresPretest: parseBool(r.butuh_pretest),
      requiredHskCert: r.syarat_sertifikat_hsk || null,
      packageComponents: r.komponen_paket || null,
      isActive: parseBool(r.is_aktif),
    })),
  });
  console.log(`[SEED] Imported ${programsRows.length} programs.`);

  const classesRows = parseCsvFile(path.join(dataDir, 'classes.csv'));
  await prisma.classSchedule.createMany({
    data: classesRows.map((r) => ({
      classId: r.class_id,
      periodId: r.period_id,
      programId: r.program_id,
      groupName: r.kelompok,
      teacherId: r.teacher_id,
      room: r.ruang,
      startTime: r.jam_mulai,
      endTime: r.jam_selesai,
      quotaMax: Number.parseInt(r.kuota, 10) || 15,
    })),
  });
  console.log(`[SEED] Imported ${classesRows.length} class schedules.`);

  // Preload assessments map so student.hasPretest and recommendedHsk stay consistent
  const assessmentsRows = parseCsvFile(path.join(dataDir, 'assessments.csv'));
  const latestAssessmentByStudent = new Map<string, CsvRow>();
  for (const row of assessmentsRows) {
    latestAssessmentByStudent.set(row.student_id, row);
  }

  // 5. Seed Students
  const studentsRows = parseCsvFile(path.join(dataDir, 'students.csv'));
  await prisma.student.createMany({
    data: studentsRows.map((r) => {
      const assess = latestAssessmentByStudent.get(r.student_id);
      const hasPretest = Boolean(assess);
      return {
        studentId: r.student_id,
        studentCode: r.kode_siswa || null,
        fullName: r.nama,
        phone: normalizePhone(r.kontak),
        city: r.alamat_kota || null,
        age: parseOptionalInt(r.usia),
        highestHskCert: r.sertifikat_hsk_tertinggi || null,
        status: (r.status as StudentStatus) || 'calon',
        hasPretest,
        recommendedHsk: assess
          ? assess.level_final_laoshi || assess.level_saran_model || assess.level_diminta
          : r.sertifikat_hsk_tertinggi || 'Belum ditentukan (Wajib Pre-Test)',
        isArchived: parseBool(r.is_archived),
        notes: r.catatan || null,
        registeredAt: parseDateValue(r.tanggal_daftar_pertama),
        managedById: adminUser.userId,
      };
    }),
  });
  console.log(`[SEED] Imported ${studentsRows.length} students.`);

  // 6. Seed Registrations, Items, and Enrollments
  const registrationsRows = parseCsvFile(path.join(dataDir, 'registrations.csv'));
  await prisma.registration.createMany({
    data: registrationsRows.map((r) => ({
      registrationId: r.registration_id,
      studentId: r.student_id,
      periodId: r.period_id,
      registeredDate: parseDateValue(r.tanggal_daftar),
      studentType: (r.jenis_siswa as StudentType) || 'baru',
      learningMode: (r.mode_belajar as LearningMode) || 'offline',
      needsDorm: parseBool(r.butuh_asrama),
      status: (r.status as StudentStatus) || 'calon',
      pretestStatus: (r.pretest_status as PretestStatus) || 'belum',
      totalPriceIdr: parseFloatStrict(r.harga_total_idr),
    })),
  });
  console.log(`[SEED] Imported ${registrationsRows.length} registrations.`);

  const regItemsRows = parseCsvFile(path.join(dataDir, 'registration_items.csv'));
  await prisma.registrationItem.createMany({
    data: regItemsRows.map((r) => ({
      itemId: r.item_id,
      registrationId: r.registration_id,
      programId: r.program_id,
      requestedProgramId: r.program_diminta_id || r.program_id,
      priceIdr: parseFloatStrict(r.harga_idr),
    })),
  });
  console.log(`[SEED] Imported ${regItemsRows.length} registration items.`);

  const enrollmentsRows = parseCsvFile(path.join(dataDir, 'enrollments.csv'));
  await prisma.enrollment.createMany({
    data: enrollmentsRows.map((r) => ({
      enrollmentId: r.enrollment_id,
      registrationId: r.registration_id,
      itemId: r.item_id,
      studentId: r.student_id,
      classId: r.class_id,
      conflictChecked: true,
      quotaVerified: true,
    })),
  });
  console.log(`[SEED] Imported ${enrollmentsRows.length} enrollments.`);

  // 7. Seed Assessments (6-component interview scoring)
  await prisma.assessment.createMany({
    data: assessmentsRows.map((r) => ({
      assessmentId: r.assessment_id,
      studentId: r.student_id,
      registrationId: r.registration_id || null,
      assessmentType: (r.jenis_penilaian as AssessmentType) || 'pretest_wawancara',
      requestedLevel: r.level_diminta,
      evaluatorId: r.penilai_id || null,
      assessmentDate: parseDateValue(r.tanggal),
      pronunciationScore: parseFloatStrict(r.skor_pelafalan),
      fluencyScore: parseFloatStrict(r.skor_kelancaran),
      grammarScore: parseFloatStrict(r.skor_tata_bahasa),
      vocabScore: parseFloatStrict(r.skor_kosakata),
      toneScore: parseFloatStrict(r.skor_nada),
      communicationScore: parseFloatStrict(r.skor_komunikasi),
      totalScore: parseFloatStrict(r.skor_total),
      modelSuggestedLevel: r.level_saran_model || null,
      finalLaoshiLevel: r.level_final_laoshi || null,
      laoshiNotes: r.catatan_laoshi || null,
      isValidated: Boolean(r.level_final_laoshi),
    })),
  });
  console.log(`[SEED] Imported ${assessmentsRows.length} assessments.`);

  // 8. Seed Payments, Ledger, Refunds, Status History & Reviews
  const paymentsRows = parseCsvFile(path.join(dataDir, 'payments.csv'));
  await prisma.payment.createMany({
    data: paymentsRows.map((r) => ({
      paymentId: r.payment_id,
      registrationId: r.registration_id,
      studentId: r.student_id,
      paidDate: parseDateValue(r.tanggal_bayar),
      amountIdr: parseFloatStrict(r.jumlah_idr),
      method: (r.metode as PaymentMethod) || 'transfer',
      paymentKind: (r.jenis as PaymentKind) || 'dp',
      recordedBy: adminUser.userId,
    })),
  });
  console.log(`[SEED] Imported ${paymentsRows.length} payments.`);

  const ledgerRows = parseCsvFile(path.join(dataDir, 'ledger.csv'));
  await prisma.ledger.createMany({
    data: ledgerRows.map((r) => ({
      txId: r.tx_id,
      txDate: parseDateValue(r.tanggal),
      txType: (r.tipe as TransactionType) || 'masuk',
      category: (r.kategori as LedgerCategory) || 'operasional_lain',
      description: r.deskripsi,
      amountIdr: parseFloatStrict(r.nominal_idr),
      paymentId: r.payment_id || null,
    })),
  });
  console.log(`[SEED] Imported ${ledgerRows.length} ledger transactions.`);

  const refundsRows = parseCsvFile(path.join(dataDir, 'refunds.csv'));
  await prisma.refund.createMany({
    data: refundsRows.map((r) => ({
      refundId: r.refund_id,
      registrationId: r.registration_id,
      studentId: r.student_id,
      requestDate: parseDateValue(r.tanggal_permintaan),
      reason: r.alasan,
      hasAttendedClass: parseBool(r.sudah_ikut_kelas),
      isEligible: parseBool(r.dapat_dipertimbangkan),
      noRefundPolicy: true,
      notes: r.catatan || null,
    })),
  });
  console.log(`[SEED] Imported ${refundsRows.length} refund requests.`);

  const historyRows = parseCsvFile(path.join(dataDir, 'status_history.csv'));
  await prisma.statusHistory.createMany({
    data: historyRows.map((r) => ({
      historyId: r.history_id,
      registrationId: r.registration_id,
      studentId: r.student_id,
      oldStatus: r.status_lama ? (r.status_lama as StudentStatus) : null,
      newStatus: (r.status_baru as StudentStatus) || 'calon',
      cancelStage: r.tahap_batal || null,
      reasonCategory: r.alasan_kategori || null,
      reasonNotes: r.alasan_catatan || null,
      changedById: adminUser.userId,
      changedAt: parseDateValue(r.waktu_perubahan),
    })),
  });
  console.log(`[SEED] Imported ${historyRows.length} status history entries.`);

  const reviewsRows = parseCsvFile(path.join(dataDir, 'reviews.csv'));
  await prisma.review.createMany({
    data: reviewsRows.map((r) => ({
      reviewId: r.review_id,
      studentId: r.student_id,
      reviewDate: parseDateValue(r.tanggal),
      rating: Number.parseInt(r.rating, 10) || 5,
      reviewText: r.teks_ulasan,
      sentimentLabel: r.label_sentimen ? (r.label_sentimen as ReviewSentiment) : null,
      labelSource: r.sumber_label || null,
    })),
  });
  console.log(`[SEED] Imported ${reviewsRows.length} reviews.`);

  console.log('[SEED] Database seeding with DS datasets completed successfully.');
}

main()
  .catch((error) => {
    console.error('[ERROR] Database seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
