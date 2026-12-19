import swaggerUi from 'swagger-ui-express';

export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Haoxing Core API Documentation',
    version: '1.0.0',
    description: 'Dokumentasi Haoxing core API Team',
    contact: {
      name: 'Haoxing Core API Team',
    },
  },
  servers: [
    {
      url: '/',
      description: 'Active Server (Current Origin)',
    },
    {
      url: 'http://localhost:3000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan token JWT saja (tanpa kata Bearer)',
      },
    },
    schemas: {
      LoginInput: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@haoxing.id' },
          password: { type: 'string', example: 'haoxing2026' },
        },
      },
      RefreshTokenInput: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
          refreshToken: { type: 'string' },
        },
      },
      ChangePasswordInput: {
        type: 'object',
        required: ['currentPassword', 'newPassword', 'confirmNewPassword'],
        properties: {
          currentPassword: { type: 'string', example: 'haoxing2026' },
          newPassword: { type: 'string', example: 'haoxingBaru2026' },
          confirmNewPassword: { type: 'string', example: 'haoxingBaru2026' },
        },
      },
      CreateStudentInput: {
        type: 'object',
        required: ['fullName', 'phone'],
        properties: {
          fullName: { type: 'string', example: 'Nadia Putri Maharani' },
          phone: { type: 'string', example: '0812-3456-7810' },
          city: { type: 'string', nullable: true, example: 'Surabaya' },
          age: { type: 'integer', nullable: true, example: 22 },
          highestHskCert: { type: 'string', nullable: true, example: 'HSK 1' },
          status: {
            type: 'string',
            enum: ['calon', 'terdaftar', 'aktif', 'selesai', 'batal'],
            default: 'calon',
          },
          hasPretest: { type: 'boolean', default: false },
          recommendedHsk: { type: 'string', nullable: true, example: 'HSK 1' },
          notes: { type: 'string', nullable: true, example: 'Minat kelas intensif pagi' },
        },
      },
      UpdateStudentInput: {
        type: 'object',
        properties: {
          fullName: { type: 'string', example: 'Nadia Putri Maharani' },
          phone: { type: 'string', example: '0812-3456-7899' },
          city: { type: 'string', nullable: true, example: 'Malang' },
          age: { type: 'integer', nullable: true, example: 23 },
          highestHskCert: { type: 'string', nullable: true, example: 'HSK 2' },
          status: {
            type: 'string',
            enum: ['calon', 'terdaftar', 'aktif', 'selesai', 'batal'],
          },
          hasPretest: { type: 'boolean' },
          recommendedHsk: { type: 'string', nullable: true, example: 'HSK 2' },
          isArchived: { type: 'boolean' },
          notes: { type: 'string', nullable: true },
        },
      },
      CreateProgramInput: {
        type: 'object',
        required: ['programName', 'programType', 'levelCode', 'availableModes', 'priceIdr'],
        properties: {
          programName: { type: 'string', example: 'HSK 1' },
          programType: { type: 'string', example: 'hsk' },
          levelCode: { type: 'string', example: 'HSK 1' },
          availableModes: { type: 'string', example: 'online,offline' },
          priceIdr: { type: 'number', example: 750000 },
          defaultQuota: { type: 'integer', default: 15 },
          sessionCount: { type: 'integer', default: 20 },
          requiresPretest: { type: 'boolean', default: false },
          requiredHskCert: { type: 'string', nullable: true, example: 'HSK 1' },
          packageComponents: { type: 'string', nullable: true },
          isActive: { type: 'boolean', default: true },
        },
      },
      UpdateProgramInput: {
        type: 'object',
        properties: {
          programName: { type: 'string' },
          priceIdr: { type: 'number' },
          defaultQuota: { type: 'integer' },
          isActive: { type: 'boolean' },
          requiresPretest: { type: 'boolean' },
        },
      },
      CreateClassInput: {
        type: 'object',
        required: [
          'periodId',
          'programId',
          'groupName',
          'teacherId',
          'room',
          'startTime',
          'endTime',
        ],
        properties: {
          periodId: { type: 'string', example: 'PR202612' },
          programId: { type: 'string', example: 'P01' },
          groupName: { type: 'string', example: 'A' },
          teacherId: { type: 'string', example: 'T03' },
          room: { type: 'string', example: 'Shanghai B' },
          startTime: { type: 'string', example: '08:45' },
          endTime: { type: 'string', example: '10:15' },
          quotaMax: { type: 'integer', example: 15 },
        },
      },
      UpdateClassInput: {
        type: 'object',
        properties: {
          groupName: { type: 'string' },
          teacherId: { type: 'string' },
          room: { type: 'string' },
          startTime: { type: 'string', example: '10:30' },
          endTime: { type: 'string', example: '12:00' },
          quotaMax: { type: 'integer' },
        },
      },
      CreateEnrollmentInput: {
        type: 'object',
        required: ['studentId', 'classId'],
        properties: {
          studentId: { type: 'string', example: 'HX-26101' },
          classId: { type: 'string', example: 'C0001' },
          learningMode: { type: 'string', enum: ['online', 'offline'], default: 'offline' },
          needsDorm: { type: 'boolean', default: false },
        },
      },
      CreatePaymentInput: {
        type: 'object',
        required: ['registrationId', 'amountIdr', 'method', 'paymentKind'],
        properties: {
          registrationId: { type: 'string', example: 'G0001' },
          studentId: { type: 'string', example: 'S0001' },
          paidDate: { type: 'string', format: 'date', example: '2026-12-02' },
          amountIdr: { type: 'number', example: 500000 },
          method: { type: 'string', enum: ['tunai', 'qris', 'transfer'], example: 'transfer' },
          paymentKind: { type: 'string', enum: ['dp', 'pelunasan'], example: 'dp' },
          description: { type: 'string', example: 'Pembayaran G0001 (dp)' },
        },
      },
      CreateLedgerInput: {
        type: 'object',
        required: ['txType', 'category', 'description', 'amountIdr'],
        properties: {
          txDate: { type: 'string', format: 'date', example: '2026-12-02' },
          txType: { type: 'string', enum: ['masuk', 'keluar'], example: 'keluar' },
          category: {
            type: 'string',
            enum: [
              'pembayaran_siswa',
              'sewa_studio',
              'internet_listrik',
              'iklan',
              'gaji_pengajar',
              'operasional_lain',
            ],
            example: 'internet_listrik',
          },
          description: { type: 'string', example: 'Pembayaran tagihan internet Desember 2026' },
          amountIdr: { type: 'number', example: 450000 },
        },
      },
      UpdateLedgerInput: {
        type: 'object',
        properties: {
          txDate: { type: 'string', format: 'date', example: '2026-12-02' },
          txType: { type: 'string', enum: ['masuk', 'keluar'] },
          category: {
            type: 'string',
            enum: [
              'pembayaran_siswa',
              'sewa_studio',
              'internet_listrik',
              'iklan',
              'gaji_pengajar',
              'operasional_lain',
            ],
          },
          description: { type: 'string' },
          amountIdr: { type: 'number' },
        },
      },
      CreateRefundInput: {
        type: 'object',
        required: ['registrationId', 'reason'],
        properties: {
          registrationId: { type: 'string', example: 'G0079' },
          studentId: { type: 'string', example: 'S0079' },
          requestDate: { type: 'string', format: 'date', example: '2026-12-02' },
          reason: { type: 'string', example: 'Jadwal kerja bentrok' },
          hasAttendedClass: { type: 'boolean', example: false },
          notes: { type: 'string', nullable: true, example: 'Menunggu persetujuan pemilik' },
        },
      },
      UpdateRefundInput: {
        type: 'object',
        properties: {
          hasAttendedClass: { type: 'boolean' },
          isEligible: { type: 'boolean' },
          notes: { type: 'string', nullable: true },
        },
      },
      CreateReviewInput: {
        type: 'object',
        required: ['studentId', 'rating', 'reviewText'],
        properties: {
          studentId: { type: 'string', example: 'S0001' },
          reviewDate: { type: 'string', format: 'date', example: '2026-12-02' },
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          reviewText: {
            type: 'string',
            example: 'Laoshi sangat sabar dan materi HSK 1 mudah dipahami.',
          },
          sentimentLabel: { type: 'string', nullable: true, enum: ['positif', 'negatif'] },
          labelSource: { type: 'string', nullable: true, example: 'admin_manual' },
        },
      },
      UpdateReviewInput: {
        type: 'object',
        properties: {
          reviewDate: { type: 'string', format: 'date' },
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          reviewText: { type: 'string' },
          sentimentLabel: { type: 'string', nullable: true, enum: ['positif', 'negatif'] },
          labelSource: { type: 'string', nullable: true },
        },
      },
      AskFaqInput: {
        type: 'object',
        required: ['pertanyaan'],
        properties: {
          pertanyaan: {
            type: 'string',
            minLength: 3,
            maxLength: 500,
            example: 'halo mau tanya tanya kelas nih',
          },
        },
      },
      PredictLevelInput: {
        type: 'object',
        required: [
          'level_diminta',
          'pelafalan',
          'kelancaran',
          'tata_bahasa',
          'kosakata',
          'nada',
          'komunikasi',
        ],
        properties: {
          level_diminta: {
            type: 'integer',
            minimum: 1,
            maximum: 5,
            example: 3,
            description:
              'Level Shuo yang diminta (1-5, juga mendukung format "Shuo 3" atau alias requestedLevel)',
          },
          pelafalan: { type: 'number', minimum: 0, maximum: 100, example: 85 },
          kelancaran: { type: 'number', minimum: 0, maximum: 100, example: 80 },
          tata_bahasa: { type: 'number', minimum: 0, maximum: 100, example: 78 },
          kosakata: { type: 'number', minimum: 0, maximum: 100, example: 82 },
          nada: { type: 'number', minimum: 0, maximum: 100, example: 84 },
          komunikasi: { type: 'number', minimum: 0, maximum: 100, example: 88 },
        },
      },
      PredictHskInput: {
        type: 'object',
        required: ['pelafalan', 'kelancaran', 'tata_bahasa', 'kosakata', 'nada', 'komunikasi'],
        properties: {
          pelafalan: { type: 'number', minimum: 0, maximum: 100, example: 85 },
          kelancaran: { type: 'number', minimum: 0, maximum: 100, example: 80 },
          tata_bahasa: { type: 'number', minimum: 0, maximum: 100, example: 78 },
          kosakata: { type: 'number', minimum: 0, maximum: 100, example: 82 },
          nada: { type: 'number', minimum: 0, maximum: 100, example: 84 },
          komunikasi: { type: 'number', minimum: 0, maximum: 100, example: 88 },
        },
      },
      CreateAssessmentInput: {
        type: 'object',
        required: [
          'pronunciationScore',
          'fluencyScore',
          'grammarScore',
          'vocabScore',
          'toneScore',
          'communicationScore',
        ],
        properties: {
          studentId: {
            type: 'string',
            example: 'HX-26001',
            description: 'Isi studentId untuk siswa yang sudah ada ATAU isi objek newStudent',
          },
          newStudent: {
            type: 'object',
            description: 'Opsional: data onboarding siswa baru jika belum terdaftar',
            required: ['fullName', 'phone'],
            properties: {
              fullName: { type: 'string', example: 'Budi Santoso' },
              phone: { type: 'string', example: '0812-3456-9900' },
              city: { type: 'string', nullable: true, example: 'Jakarta' },
              age: { type: 'integer', nullable: true, example: 21 },
              highestHskCert: { type: 'string', nullable: true, example: 'Belum ada' },
              notes: { type: 'string', nullable: true },
            },
          },
          registrationId: { type: 'string', example: 'REG-2026-0001' },
          assessmentType: {
            type: 'string',
            enum: ['pretest_wawancara', 'nilai_akhir_kelas'],
            default: 'pretest_wawancara',
          },
          track: { type: 'string', enum: ['shuo', 'hsk'], example: 'shuo' },
          requestedLevel: { type: 'string', example: 'Shuo 3' },
          evaluatorId: { type: 'string', example: 'L01' },
          assessmentDate: { type: 'string', format: 'date', example: '2026-12-05' },
          pronunciationScore: { type: 'number', minimum: 0, maximum: 100, example: 85 },
          fluencyScore: { type: 'number', minimum: 0, maximum: 100, example: 80 },
          grammarScore: { type: 'number', minimum: 0, maximum: 100, example: 78 },
          vocabScore: { type: 'number', minimum: 0, maximum: 100, example: 82 },
          toneScore: { type: 'number', minimum: 0, maximum: 100, example: 84 },
          communicationScore: { type: 'number', minimum: 0, maximum: 100, example: 88 },
          modelSuggestedLevel: { type: 'string', nullable: true, example: 'Shuo 3' },
          confidenceScore: { type: 'number', nullable: true, example: 0.72 },
          finalLaoshiLevel: { type: 'string', nullable: true, example: 'Shuo 3' },
          laoshiNotes: {
            type: 'string',
            nullable: true,
            example: 'Pelafalan bagus, lanjut Shuo 3',
          },
          isValidated: { type: 'boolean', example: true },
          skipAi: { type: 'boolean', default: false },
        },
      },
      UpdateAssessmentInput: {
        type: 'object',
        properties: {
          track: { type: 'string', enum: ['shuo', 'hsk'] },
          requestedLevel: { type: 'string', example: 'Shuo 3' },
          evaluatorId: { type: 'string', nullable: true, example: 'L01' },
          assessmentDate: { type: 'string', format: 'date' },
          pronunciationScore: { type: 'number', minimum: 0, maximum: 100 },
          fluencyScore: { type: 'number', minimum: 0, maximum: 100 },
          grammarScore: { type: 'number', minimum: 0, maximum: 100 },
          vocabScore: { type: 'number', minimum: 0, maximum: 100 },
          toneScore: { type: 'number', minimum: 0, maximum: 100 },
          communicationScore: { type: 'number', minimum: 0, maximum: 100 },
          modelSuggestedLevel: { type: 'string', nullable: true },
          confidenceScore: { type: 'number', nullable: true },
          finalLaoshiLevel: { type: 'string', nullable: true, example: 'Shuo 4' },
          laoshiNotes: { type: 'string', nullable: true },
          isValidated: { type: 'boolean', example: true },
          reEvaluateAi: { type: 'boolean', default: false },
        },
      },
      SiteContentInput: {
        type: 'object',
        required: ['hero', 'programs', 'tutors', 'contact'],
        properties: {
          hero: {
            type: 'object',
            required: ['title'],
            properties: {
              eyebrow: { type: 'string', maxLength: 80, example: 'by Haoxing Mandarin Center' },
              title: { type: 'string', maxLength: 80, example: 'Kursus Bahasa Mandarin' },
              subtitle: {
                type: 'string',
                maxLength: 400,
                example: 'Percakapan Real Life China untuk pemula hingga mahir',
              },
              ctaLabel: { type: 'string', maxLength: 40, example: 'Daftar via WhatsApp' },
              highlights: {
                type: 'array',
                maxItems: 5,
                items: { type: 'string', maxLength: 40 },
                example: ['Online atau Offline', 'Cocok untuk Pemula'],
              },
              imageUrl: { type: 'string', example: '/assets/banners/hero-haoxing.png' },
            },
          },
          programs: {
            type: 'array',
            maxItems: 12,
            items: {
              type: 'object',
              required: ['name'],
              properties: {
                id: { type: 'string', example: 'level-1-percakapan' },
                name: {
                  type: 'string',
                  maxLength: 80,
                  example: 'Level 1 Percakapan Real Life China',
                },
                description: { type: 'string', maxLength: 300 },
                tag: { type: 'string', maxLength: 30, example: 'Kelas Hemat' },
                priceLabel: { type: 'string', maxLength: 40, example: 'Rp150.000' },
                priceNote: {
                  type: 'string',
                  maxLength: 80,
                  example: 'per 2 minggu, kuota terbatas',
                },
                features: {
                  type: 'array',
                  maxItems: 10,
                  items: { type: 'string', maxLength: 120 },
                  example: ['Bukan Mandarin buku'],
                },
              },
            },
          },
          tutors: {
            type: 'array',
            maxItems: 24,
            items: {
              type: 'object',
              required: ['name', 'mode'],
              properties: {
                id: { type: 'string', example: 'zum' },
                name: { type: 'string', maxLength: 80, example: 'Zum Laoshi' },
                mode: { type: 'string', enum: ['online', 'offline'], example: 'offline' },
                credentials: {
                  type: 'array',
                  maxItems: 6,
                  items: { type: 'string', maxLength: 120 },
                },
              },
            },
          },
          contact: {
            type: 'object',
            required: ['whatsapp'],
            properties: {
              address: {
                type: 'string',
                maxLength: 300,
                example: 'Jl. Anyelir No.8, Tulungrejo, Pare, Kampung Inggris',
              },
              whatsapp: { type: 'string', example: '0857-8822-4741' },
              instagram: { type: 'string', example: '@haoxingmandarin.center' },
            },
          },
        },
      },
      CmsImageUploadResult: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            example:
              'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1700000000/haoxing/cms/hero/banner',
          },
          publicId: { type: 'string', example: 'haoxing/cms/hero/banner' },
          format: { type: 'string', example: 'webp' },
          bytes: { type: 'integer', example: 124560 },
          width: { type: 'integer', nullable: true, example: 1200 },
          height: { type: 'integer', nullable: true, example: 630 },
        },
      },
      CreateTeacherInput: {
        type: 'object',
        required: ['name', 'specialization'],
        properties: {
          name: { type: 'string', maxLength: 100, example: 'Lin Laoshi' },
          specialization: {
            type: 'string',
            maxLength: 255,
            example: 'HSK 4, Grammar 4, Shuo 3',
          },
        },
      },
      UpdateTeacherInput: {
        type: 'object',
        properties: {
          name: { type: 'string', maxLength: 100, example: 'Lin Laoshi' },
          specialization: { type: 'string', maxLength: 255, example: 'HSK 5, Shuo 4' },
        },
      },
      CreatePeriodInput: {
        type: 'object',
        required: ['month', 'startDate', 'endDate', 'dpDeadline'],
        properties: {
          periodId: { type: 'string', example: 'PR202701' },
          month: { type: 'string', example: '2027-01' },
          startDate: { type: 'string', format: 'date', example: '2027-01-11' },
          endDate: { type: 'string', format: 'date', example: '2027-02-05' },
          dpDeadline: { type: 'string', format: 'date', example: '2027-01-09' },
        },
      },
      UpdatePeriodInput: {
        type: 'object',
        properties: {
          month: { type: 'string', example: '2027-01' },
          startDate: { type: 'string', format: 'date' },
          endDate: { type: 'string', format: 'date' },
          dpDeadline: { type: 'string', format: 'date' },
        },
      },
    },
  },
  paths: {
    '/api/v1/health': {
      get: {
        summary: 'Health Check Server & Koneksi Neon Database',
        tags: ['General'],
        responses: {
          200: { description: 'Server dan koneksi Neon PostgreSQL berjalan normal' },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        summary: 'Login Akun (Admin / Pemilik / Laoshi)',
        tags: ['Auth'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginInput' },
            },
          },
        },
        responses: {
          200: { description: 'Login berhasil, mengembalikan accessToken dan refreshToken' },
          400: { description: 'Validasi login gagal' },
          401: { description: 'Email atau password salah' },
        },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        summary: 'Memperbarui Access Token Menggunakan Refresh Token',
        tags: ['Auth'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RefreshTokenInput' },
            },
          },
        },
        responses: {
          200: { description: 'Token baru berhasil dibuat' },
          401: { description: 'Refresh token tidak valid atau kedaluwarsa' },
        },
      },
    },
    '/api/v1/auth/me': {
      get: {
        summary: 'Mendapatkan Profil Pengguna yang Sedang Login',
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Profil berhasil diambil' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
        },
      },
    },
    '/api/v1/auth/change-password': {
      patch: {
        summary: 'Memperbarui Password Pengguna yang Sedang Login',
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ChangePasswordInput' },
            },
          },
        },
        responses: {
          200: { description: 'Password berhasil diperbarui' },
          400: { description: 'Password lama salah atau konfirmasi tidak cocok' },
          401: { description: 'Pengguna tidak terautentikasi' },
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        summary: 'Logout dari Sistem',
        tags: ['Auth'],
        responses: {
          200: { description: 'Logout berhasil' },
        },
      },
    },
    '/api/v1/students': {
      get: {
        summary: 'Mengambil Daftar Siswa dengan Search & Filter (Admin / Pemilik)',
        tags: ['Students'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'query',
            name: 'search',
            schema: { type: 'string' },
            description: 'Cari berdasarkan nama, ID siswa, kode siswa, telepon, atau kota',
          },
          {
            in: 'query',
            name: 'status',
            schema: { type: 'string', enum: ['calon', 'terdaftar', 'aktif', 'selesai', 'batal'] },
            description: 'Filter berdasarkan status pendaftaran siswa',
          },
          {
            in: 'query',
            name: 'hasPretest',
            schema: { type: 'string', enum: ['true', 'false'] },
            description: 'Filter siswa berdasarkan status keikutsertaan pre-test',
          },
          {
            in: 'query',
            name: 'isArchived',
            schema: { type: 'string', enum: ['true', 'false'] },
            description: 'Filter siswa berdasarkan status arsip',
          },
          {
            in: 'query',
            name: 'page',
            schema: { type: 'integer', default: 1 },
            description: 'Nomor halaman paginasi',
          },
          {
            in: 'query',
            name: 'limit',
            schema: { type: 'integer', default: 50 },
            description: 'Jumlah data per halaman (maksimal 500)',
          },
        ],
        responses: {
          200: { description: 'Daftar siswa beserta ringkasan jumlah per status berhasil diambil' },
          400: { description: 'Parameter filter tidak valid' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
        },
      },
      post: {
        summary: 'Menambahkan Data Siswa Baru (Khusus Admin)',
        tags: ['Students'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateStudentInput' },
            },
          },
        },
        responses: {
          201: { description: 'Data siswa berhasil ditambahkan dengan ID HX-26xxx' },
          400: { description: 'Validasi data siswa gagal' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
          403: { description: 'Akses ditolak: hanya peran admin yang diizinkan' },
        },
      },
    },
    '/api/v1/students/{id}': {
      get: {
        summary:
          'Mengambil Detail Lengkap Siswa beserta Riwayat Pre-Test & Kelas (Admin / Pemilik)',
        tags: ['Students'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'HX-26101' },
            description: 'ID unik siswa (format HX-26xxx)',
          },
        ],
        responses: {
          200: { description: 'Detail siswa berhasil diambil' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
          404: { description: 'Data siswa tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Memperbarui Data Siswa (Khusus Admin)',
        tags: ['Students'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'HX-26101' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateStudentInput' },
            },
          },
        },
        responses: {
          200: { description: 'Data siswa berhasil diperbarui' },
          400: { description: 'Validasi pembaruan data gagal' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
          403: { description: 'Akses ditolak: hanya peran admin yang diizinkan' },
          404: { description: 'Data siswa tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Menghapus Data Siswa (Khusus Admin)',
        tags: ['Students'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'HX-26101' },
          },
        ],
        responses: {
          200: { description: 'Data siswa berhasil dihapus' },
          401: { description: 'Token tidak valid atau tidak ditemukan' },
          403: { description: 'Akses ditolak: hanya peran admin yang diizinkan' },
          404: { description: 'Data siswa tidak ditemukan' },
        },
      },
    },
    '/api/v1/public/programs': {
      get: {
        summary: 'Katalog Program Aktif untuk Landing Page Publik (Tanpa Auth)',
        tags: ['Public'],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'programType', schema: { type: 'string' } },
          {
            in: 'query',
            name: 'requiresPretest',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          200: { description: 'Katalog program aktif berhasil diambil' },
        },
      },
    },
    '/api/v1/public/classes': {
      get: {
        summary: 'Jadwal Kelas Aktif untuk Landing Page Publik (Tanpa Auth)',
        tags: ['Public'],
        parameters: [
          { in: 'query', name: 'periodId', schema: { type: 'string' } },
          { in: 'query', name: 'programId', schema: { type: 'string' } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Jadwal kelas aktif beserta sisa kuota berhasil diambil' },
        },
      },
    },
    '/api/v1/programs': {
      get: {
        summary: 'Mengambil Seluruh Katalog Program (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Daftar program berhasil diambil' } },
      },
      post: {
        summary: 'Menambahkan Program Baru (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateProgramInput' } },
          },
        },
        responses: {
          201: { description: 'Program baru berhasil ditambahkan' },
          403: { description: 'Hanya admin yang diizinkan' },
        },
      },
    },
    '/api/v1/programs/teachers': {
      get: {
        summary: 'Mengambil Daftar Pengajar / Laoshi (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Daftar pengajar berhasil diambil' } },
      },
      post: {
        summary: 'Tambah Pengajar / Laoshi Baru (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateTeacherInput' } },
          },
        },
        responses: {
          201: { description: 'Pengajar baru berhasil ditambahkan' },
          400: { description: 'Validasi data pengajar gagal' },
          403: { description: 'Hanya admin yang diizinkan' },
        },
      },
    },
    '/api/v1/programs/teachers/{id}': {
      get: {
        summary: 'Detail Pengajar / Laoshi (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'T01' } },
        ],
        responses: {
          200: { description: 'Detail pengajar berhasil diambil' },
          404: { description: 'Data pengajar tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Data Pengajar / Laoshi (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'T01' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateTeacherInput' } },
          },
        },
        responses: {
          200: { description: 'Data pengajar berhasil diperbarui' },
          400: { description: 'Validasi pembaruan data pengajar gagal' },
          404: { description: 'Data pengajar tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Hapus Pengajar / Laoshi (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'T11' } },
        ],
        responses: {
          200: { description: 'Data pengajar berhasil dihapus' },
          404: { description: 'Data pengajar tidak ditemukan' },
          409: {
            description:
              'Pengajar tidak dapat dihapus karena masih memiliki jadwal kelas atau riwayat penilaian',
          },
        },
      },
    },
    '/api/v1/programs/periods': {
      get: {
        summary: 'Mengambil Daftar Periode Kelas (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Daftar periode berhasil diambil' } },
      },
      post: {
        summary: 'Buka Periode Kelas Baru (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreatePeriodInput' } },
          },
        },
        responses: {
          201: { description: 'Periode baru berhasil ditambahkan' },
          400: { description: 'Validasi data periode gagal' },
          403: { description: 'Hanya admin yang diizinkan' },
          409: { description: 'Periode untuk bulan atau ID tersebut sudah terdaftar' },
        },
      },
    },
    '/api/v1/programs/periods/{id}': {
      get: {
        summary: 'Detail Periode Kelas (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'PR202701' },
          },
        ],
        responses: {
          200: { description: 'Detail periode berhasil diambil' },
          404: { description: 'Data periode tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Data Periode Kelas (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'PR202701' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdatePeriodInput' } },
          },
        },
        responses: {
          200: { description: 'Data periode berhasil diperbarui' },
          400: { description: 'Validasi pembaruan atau rentang tanggal periode tidak valid' },
          404: { description: 'Data periode tidak ditemukan' },
          409: { description: 'Periode untuk bulan tersebut sudah terdaftar' },
        },
      },
      delete: {
        summary: 'Hapus Periode Kelas (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', example: 'PR202701' },
          },
        ],
        responses: {
          200: { description: 'Data periode berhasil dihapus' },
          404: { description: 'Data periode tidak ditemukan' },
          409: {
            description:
              'Periode tidak dapat dihapus karena masih memiliki jadwal kelas atau pendaftaran siswa',
          },
        },
      },
    },
    '/api/v1/programs/{id}': {
      get: {
        summary: 'Detail Program (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail program berhasil diambil' },
          404: { description: 'Program tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Memperbarui Program (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateProgramInput' } },
          },
        },
        responses: {
          200: { description: 'Program diperbarui' },
          404: { description: 'Program tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Menghapus Program (Khusus Admin)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Program dihapus' },
          409: { description: 'Program masih digunakan oleh kelas/pendaftaran' },
        },
      },
    },
    '/api/v1/classes': {
      get: {
        summary: 'Mengambil Daftar Jadwal Kelas & Sisa Kuota (Admin / Pemilik)',
        tags: ['Classes'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'periodId', schema: { type: 'string' } },
          { in: 'query', name: 'programId', schema: { type: 'string' } },
          { in: 'query', name: 'teacherId', schema: { type: 'string' } },
          { in: 'query', name: 'search', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Daftar jadwal kelas berhasil diambil' } },
      },
      post: {
        summary:
          'Membuat Jadwal Kelas Baru dengan Deteksi Bentrok Pengajar & Ruangan (Khusus Admin)',
        tags: ['Classes'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateClassInput' } },
          },
        },
        responses: {
          201: { description: 'Jadwal kelas berhasil dibuat' },
          404: { description: 'Periode, program, atau pengajar tidak ditemukan' },
          409: { description: 'Jadwal pengajar atau ruangan bentrok' },
        },
      },
    },
    '/api/v1/classes/{id}': {
      get: {
        summary: 'Detail Jadwal Kelas beserta Daftar Siswa Terdaftar (Admin / Pemilik)',
        tags: ['Classes'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail jadwal kelas berhasil diambil' },
          404: { description: 'Jadwal kelas tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Memperbarui Jadwal Kelas dengan Deteksi Bentrok (Khusus Admin)',
        tags: ['Classes'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateClassInput' } },
          },
        },
        responses: {
          200: { description: 'Jadwal kelas diperbarui' },
          409: { description: 'Jadwal pengajar atau ruangan bentrok' },
        },
      },
      delete: {
        summary: 'Menghapus Jadwal Kelas (Khusus Admin)',
        tags: ['Classes'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Jadwal kelas dihapus' },
          409: { description: 'Kelas sudah memiliki siswa terdaftar' },
        },
      },
    },
    '/api/v1/enrollments': {
      get: {
        summary: 'Daftar Pendaftaran Kelas Siswa (Admin / Pemilik)',
        tags: ['Enrollments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'studentId', schema: { type: 'string' } },
          { in: 'query', name: 'classId', schema: { type: 'string' } },
          { in: 'query', name: 'periodId', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Daftar enrollment berhasil diambil' } },
      },
      post: {
        summary:
          'Mendaftarkan Siswa ke Kelas dengan Cek Kuota & Deteksi Bentrok Jadwal (Khusus Admin)',
        tags: ['Enrollments'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateEnrollmentInput' } },
          },
        },
        responses: {
          201: { description: 'Siswa berhasil didaftarkan ke kelas' },
          404: { description: 'Siswa atau kelas tidak ditemukan' },
          409: { description: 'Kuota kelas penuh, duplikat, atau jadwal siswa bentrok' },
        },
      },
    },
    '/api/v1/enrollments/check-conflict': {
      get: {
        summary: 'Pre-flight Cek Kuota & Bentrok Jadwal Sebelum Pendaftaran (Admin / Pemilik)',
        tags: ['Enrollments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'studentId', required: true, schema: { type: 'string' } },
          { in: 'query', name: 'classId', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description:
              'Hasil pengecekan kelayakan, sisa kuota, daftar bentrok, dan peringatan syarat',
          },
          404: { description: 'Siswa atau kelas tidak ditemukan' },
        },
      },
    },
    '/api/v1/enrollments/{id}': {
      delete: {
        summary: 'Membatalkan Pendaftaran Siswa di Kelas (Khusus Admin)',
        tags: ['Enrollments'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Pendaftaran kelas berhasil dibatalkan' },
          404: { description: 'Data tidak ditemukan' },
        },
      },
    },
    '/api/v1/finance/payments': {
      get: {
        summary: 'Daftar Riwayat Pembayaran Siswa (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'registrationId', schema: { type: 'string' } },
          { in: 'query', name: 'studentId', schema: { type: 'string' } },
          {
            in: 'query',
            name: 'method',
            schema: { type: 'string', enum: ['tunai', 'qris', 'transfer'] },
          },
          {
            in: 'query',
            name: 'paymentKind',
            schema: { type: 'string', enum: ['dp', 'pelunasan'] },
          },
          { in: 'query', name: 'month', schema: { type: 'string', example: '2026-11' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: { description: 'Daftar pembayaran dan total nominal terpaginasi' },
        },
      },
      post: {
        summary: 'Catat Pembayaran Siswa & Sinkron Otomatis ke Buku Kas (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreatePaymentInput' } },
          },
        },
        responses: {
          201: { description: 'Pembayaran tercatat dan otomatis masuk ke buku kas Ledger' },
          400: { description: 'Validasi gagal atau studentId tidak sesuai registrasi' },
          403: { description: 'Akses ditolak untuk peran selain admin' },
          404: { description: 'Data registrasi siswa tidak ditemukan' },
        },
      },
    },
    '/api/v1/finance/payments/{id}': {
      get: {
        summary: 'Detail Pembayaran & Sisa Tagihan Registrasi (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail pembayaran berhasil diambil' },
          404: { description: 'Data pembayaran tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Hapus Pembayaran & Entri Kas Terkait (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Pembayaran dan entri kas terkait berhasil dihapus' },
          404: { description: 'Data pembayaran tidak ditemukan' },
        },
      },
    },
    '/api/v1/finance/ledger': {
      get: {
        summary: 'Daftar Transaksi Buku Kas Digital (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'txType', schema: { type: 'string', enum: ['masuk', 'keluar'] } },
          {
            in: 'query',
            name: 'category',
            schema: {
              type: 'string',
              enum: [
                'pembayaran_siswa',
                'sewa_studio',
                'internet_listrik',
                'iklan',
                'gaji_pengajar',
                'operasional_lain',
              ],
            },
          },
          { in: 'query', name: 'month', schema: { type: 'string', example: '2026-11' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: {
            description: 'Daftar transaksi kas beserta total masuk, keluar, dan net cashflow',
          },
        },
      },
      post: {
        summary: 'Catat Transaksi Pemasukan / Pengeluaran Manual (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateLedgerInput' } },
          },
        },
        responses: {
          201: { description: 'Transaksi buku kas berhasil dicatat' },
          400: { description: 'Validasi transaksi gagal' },
        },
      },
    },
    '/api/v1/finance/ledger/{id}': {
      get: {
        summary: 'Detail Transaksi Buku Kas (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail transaksi berhasil diambil' },
          404: { description: 'Transaksi tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Transaksi Buku Kas Manual (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateLedgerInput' } },
          },
        },
        responses: {
          200: { description: 'Transaksi berhasil diperbarui' },
          404: { description: 'Transaksi tidak ditemukan' },
          409: {
            description: 'Transaksi yang berasal dari pembayaran siswa tidak dapat diubah manual',
          },
        },
      },
      delete: {
        summary: 'Hapus Transaksi Buku Kas Manual (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Transaksi berhasil dihapus' },
          404: { description: 'Transaksi tidak ditemukan' },
          409: { description: 'Transaksi pembayaran siswa harus dihapus lewat endpoint payments' },
        },
      },
    },
    '/api/v1/finance/refunds': {
      get: {
        summary: 'Daftar Pengajuan Refund (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'registrationId', schema: { type: 'string' } },
          { in: 'query', name: 'studentId', schema: { type: 'string' } },
          { in: 'query', name: 'hasAttendedClass', schema: { type: 'boolean' } },
          { in: 'query', name: 'isEligible', schema: { type: 'boolean' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: { description: 'Daftar pengajuan refund beserta ringkasan kelayakan' },
        },
      },
      post: {
        summary: 'Buat Pengajuan Refund & Cek Kebijakan Kehadiran Kelas (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateRefundInput' } },
          },
        },
        responses: {
          201: { description: 'Pengajuan refund berhasil dicatat' },
          400: { description: 'Validasi gagal atau studentId tidak cocok' },
          404: { description: 'Data registrasi siswa tidak ditemukan' },
        },
      },
    },
    '/api/v1/finance/refunds/{id}': {
      get: {
        summary: 'Detail Pengajuan Refund (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail pengajuan refund berhasil diambil' },
          404: { description: 'Data tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Status Kelayakan / Catatan Refund (Khusus Admin)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateRefundInput' } },
          },
        },
        responses: {
          200: { description: 'Status pengajuan refund berhasil diperbarui' },
          404: { description: 'Data tidak ditemukan' },
        },
      },
    },
    '/api/v1/finance/reports/summary': {
      get: {
        summary: 'Ringkasan Laporan Keuangan Bulanan / Periode (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'month', schema: { type: 'string', example: '2026-11' } },
          { in: 'query', name: 'year', schema: { type: 'string', example: '2026' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'txType', schema: { type: 'string', enum: ['masuk', 'keluar'] } },
          {
            in: 'query',
            name: 'category',
            schema: {
              type: 'string',
              enum: [
                'pembayaran_siswa',
                'sewa_studio',
                'internet_listrik',
                'iklan',
                'gaji_pengajar',
                'operasional_lain',
              ],
            },
          },
        ],
        responses: {
          200: { description: 'Ringkasan kas, kategori, metode bayar, tren bulanan, dan refund' },
        },
      },
    },
    '/api/v1/finance/reports/export': {
      get: {
        summary: 'Export CSV Buku Kas / Pembayaran (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'query',
            name: 'exportType',
            schema: { type: 'string', enum: ['ledger', 'payments'], default: 'ledger' },
          },
          { in: 'query', name: 'month', schema: { type: 'string', example: '2026-11' } },
          { in: 'query', name: 'year', schema: { type: 'string', example: '2026' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'txType', schema: { type: 'string', enum: ['masuk', 'keluar'] } },
        ],
        responses: {
          200: { description: 'File CSV siap unduh (text/csv)' },
        },
      },
    },
    '/api/v1/finance/reports/print': {
      get: {
        summary: 'Payload JSON Siap Cetak Laporan Keuangan (Admin / Pemilik)',
        tags: ['Finance'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'month', schema: { type: 'string', example: '2026-11' } },
          { in: 'query', name: 'year', schema: { type: 'string', example: '2026' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
        ],
        responses: {
          200: { description: 'Payload terstruktur untuk tampilan cetak / PDF' },
        },
      },
    },
    '/api/v1/reviews': {
      get: {
        summary: 'Daftar Ulasan Siswa & Statistik Sentimen (Admin / Pemilik)',
        tags: ['Reviews'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'studentId', schema: { type: 'string' } },
          { in: 'query', name: 'rating', schema: { type: 'integer', minimum: 1, maximum: 5 } },
          {
            in: 'query',
            name: 'sentimentLabel',
            schema: { type: 'string', enum: ['positif', 'negatif'] },
          },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: { description: 'Daftar ulasan beserta rata-rata rating dan hitungan sentimen' },
        },
      },
      post: {
        summary: 'Tambah Ulasan Siswa (Khusus Admin)',
        tags: ['Reviews'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateReviewInput' } },
          },
        },
        responses: {
          201: { description: 'Ulasan siswa berhasil ditambahkan' },
          404: { description: 'Data siswa tidak ditemukan' },
        },
      },
    },
    '/api/v1/reviews/{id}': {
      get: {
        summary: 'Detail Ulasan Siswa (Admin / Pemilik)',
        tags: ['Reviews'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Detail ulasan berhasil diambil' },
          404: { description: 'Data ulasan tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Ulasan / Label Sentimen (Khusus Admin)',
        tags: ['Reviews'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateReviewInput' } },
          },
        },
        responses: {
          200: { description: 'Data ulasan berhasil diperbarui' },
          404: { description: 'Data ulasan tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Hapus Ulasan Siswa (Khusus Admin)',
        tags: ['Reviews'],
        security: [{ BearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Data ulasan berhasil dihapus' },
          404: { description: 'Data ulasan tidak ditemukan' },
        },
      },
    },
    '/api/v1/public/faq': {
      post: {
        summary: 'Tanya Asisten Gen AI FAQ Publik via Backend (Landing Page)',
        tags: ['Public Catalog'],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/AskFaqInput' } },
          },
        },
        responses: {
          200: { description: 'Jawaban AI berhasil dihasilkan dan riwayat tersimpan di database' },
          400: { description: 'Pertanyaan FAQ tidak valid' },
          429: { description: 'Melebihi batas rate limit permintaan FAQ' },
          502: { description: 'Layanan Gen AI mengembalikan error atau format tidak sesuai' },
          503: { description: 'Layanan Gen AI sedang tidak dapat dihubungi' },
          504: { description: 'Layanan Gen AI melebihi batas waktu respons' },
        },
      },
    },
    '/api/v1/faq': {
      post: {
        summary: 'Tanya Asisten Gen AI FAQ dari Dashboard (Admin / Pemilik)',
        tags: ['FAQ Gen AI'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/AskFaqInput' } },
          },
        },
        responses: {
          200: { description: 'Jawaban AI berhasil dihasilkan dan riwayat tersimpan di database' },
          400: { description: 'Pertanyaan FAQ tidak valid' },
          502: { description: 'Layanan Gen AI gagal memproses pertanyaan' },
          503: { description: 'Layanan Gen AI sedang tidak tersedia' },
          504: { description: 'Layanan Gen AI timeout' },
        },
      },
    },
    '/api/v1/faq/history': {
      get: {
        summary: 'Riwayat Pertanyaan & Hasil Layanan Gen AI FAQ (Admin / Pemilik)',
        tags: ['FAQ Gen AI'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'status', schema: { type: 'string', enum: ['success', 'failed'] } },
          { in: 'query', name: 'mode', schema: { type: 'string', example: 'generative' } },
          { in: 'query', name: 'startDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', format: 'date' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: {
            description: 'Daftar riwayat FAQ beserta statistik sukses/gagal dan rata-rata latensi',
          },
        },
      },
    },
    '/api/v1/faq/history/{id}': {
      get: {
        summary: 'Detail Riwayat Gen AI FAQ (Admin / Pemilik)',
        tags: ['FAQ Gen AI'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          200: { description: 'Detail riwayat FAQ berhasil diambil' },
          404: { description: 'Data riwayat FAQ tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Hapus Riwayat Gen AI FAQ (Khusus Admin)',
        tags: ['FAQ Gen AI'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          200: { description: 'Data riwayat FAQ berhasil dihapus' },
          404: { description: 'Data riwayat FAQ tidak ditemukan' },
        },
      },
    },
    '/api/v1/assessments/predict-level': {
      post: {
        summary: 'Prediksi Saran Level Shuo (1-5) via AI (Khusus Admin)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/PredictLevelInput' } },
          },
        },
        responses: {
          200: { description: 'Saran level Shuo dari AI atau fallback lokal berhasil dihasilkan' },
          400: { description: 'Parameter prediksi level Shuo tidak valid' },
          401: { description: 'Token JWT tidak valid atau tidak tersedia' },
          403: { description: 'Hanya akun admin yang dapat mengakses evaluasi prediksi' },
        },
      },
    },
    '/api/v1/assessments/predict-hsk': {
      post: {
        summary: 'Prediksi Saran Level HSK (1-4B) via AI (Khusus Admin)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/PredictHskInput' } },
          },
        },
        responses: {
          200: { description: 'Saran level HSK dari AI atau fallback lokal berhasil dihasilkan' },
          400: { description: 'Parameter prediksi level HSK tidak valid' },
          401: { description: 'Token JWT tidak valid atau tidak tersedia' },
          403: { description: 'Hanya akun admin yang dapat mengakses evaluasi prediksi' },
        },
      },
    },
    '/api/v1/assessments': {
      get: {
        summary: 'Daftar Penilaian & Pre-Test Siswa (Admin / Pemilik)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'studentId', schema: { type: 'string' } },
          { in: 'query', name: 'registrationId', schema: { type: 'string' } },
          {
            in: 'query',
            name: 'assessmentType',
            schema: { type: 'string', enum: ['pretest_wawancara', 'nilai_akhir_kelas'] },
          },
          { in: 'query', name: 'evaluatorId', schema: { type: 'string' } },
          { in: 'query', name: 'isValidated', schema: { type: 'boolean' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: {
            description: 'Daftar penilaian siswa beserta ringkasan validasi berhasil diambil',
          },
          400: { description: 'Parameter filter penilaian tidak valid' },
        },
      },
      post: {
        summary: 'Simpan Penilaian Pre-Test & Sinkronisasi Level Siswa (Khusus Admin)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreateAssessmentInput' } },
          },
        },
        responses: {
          201: { description: 'Data penilaian siswa berhasil disimpan' },
          400: {
            description: 'Data input penilaian siswa tidak valid atau registrasi tidak cocok',
          },
          403: { description: 'Hanya akun admin yang dapat menyimpan penilaian' },
          404: { description: 'Data siswa, registrasi, atau pengajar tidak ditemukan' },
        },
      },
    },
    '/api/v1/assessments/{id}': {
      get: {
        summary: 'Detail Penilaian Siswa (Admin / Pemilik)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'A0823' } },
        ],
        responses: {
          200: { description: 'Detail penilaian siswa berhasil diambil' },
          404: { description: 'Data penilaian siswa tidak ditemukan' },
        },
      },
      patch: {
        summary: 'Perbarui Skor, Override Level Laoshi, atau Re-evaluasi AI (Khusus Admin)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'A0823' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/UpdateAssessmentInput' } },
          },
        },
        responses: {
          200: { description: 'Data penilaian siswa berhasil diperbarui' },
          400: { description: 'Data pembaruan penilaian tidak valid' },
          403: { description: 'Hanya akun admin yang dapat mengubah penilaian' },
          404: { description: 'Data penilaian atau pengajar tidak ditemukan' },
        },
      },
      delete: {
        summary: 'Hapus Data Penilaian Siswa (Khusus Admin)',
        tags: ['Assessments'],
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', example: 'A0823' } },
        ],
        responses: {
          200: { description: 'Data penilaian siswa berhasil dihapus' },
          403: { description: 'Hanya akun admin yang dapat menghapus penilaian' },
          404: { description: 'Data penilaian siswa tidak ditemukan' },
        },
      },
    },
    '/api/v1/cms/content': {
      get: {
        summary: 'Ambil Konten Landing Page CMS (Publik)',
        tags: ['CMS'],
        responses: {
          200: {
            description:
              'Isi website berhasil diambil (data bernilai null jika belum pernah disimpan)',
          },
        },
      },
      put: {
        summary: 'Perbarui Seluruh Konten Landing Page CMS (Admin / Pemilik)',
        tags: ['CMS'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/SiteContentInput' } },
          },
        },
        responses: {
          200: { description: 'Isi website berhasil disimpan' },
          400: { description: 'Validasi isi website gagal' },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
          403: { description: 'Peran tidak diizinkan (laoshi ditolak)' },
          413: { description: 'Ukuran body melebihi batas maksimum 500 KB' },
        },
      },
    },
    '/api/v1/cms/image': {
      post: {
        summary: 'Unggah Gambar CMS ke Cloudinary (Admin / Pemilik)',
        tags: ['CMS'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: {
                  image: {
                    type: 'string',
                    format: 'binary',
                    description: 'File gambar (JPG, PNG, atau WebP, maksimal 4 MB)',
                  },
                  section: {
                    type: 'string',
                    enum: [
                      'hero',
                      'programs',
                      'brochures',
                      'tutors',
                      'activities',
                      'alumniStories',
                      'testimonials',
                      'general',
                    ],
                    default: 'hero',
                    description: 'Subfolder tujuan di Cloudinary',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Gambar berhasil diunggah ke Cloudinary (mengembalikan imageUrl & url)',
          },
          400: { description: 'File gambar tidak ada, format tidak didukung, atau field salah' },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
          403: { description: 'Peran tidak diizinkan (laoshi ditolak)' },
          413: { description: 'Ukuran gambar melebihi batas maksimum 4 MB' },
        },
      },
      delete: {
        summary: 'Hapus Gambar CMS dari Cloudinary (Admin / Pemilik)',
        tags: ['CMS'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Gambar berhasil dihapus' },
          400: { description: 'publicId atau imageUrl tidak valid' },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
          403: { description: 'Peran tidak diizinkan (laoshi ditolak)' },
        },
      },
    },
    '/api/v1/cms/upload': {
      post: {
        summary: 'Unggah Gambar CMS ke Cloudinary (Admin / Pemilik)',
        tags: ['CMS'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: {
                  image: {
                    type: 'string',
                    format: 'binary',
                    description: 'File gambar (JPG, PNG, atau WebP, maksimal 4 MB)',
                  },
                  section: {
                    type: 'string',
                    enum: ['hero', 'programs', 'tutors', 'general'],
                    default: 'hero',
                    description: 'Subfolder tujuan di Cloudinary',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Gambar berhasil diunggah ke Cloudinary',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Gambar berhasil diunggah' },
                    data: { $ref: '#/components/schemas/CmsImageUploadResult' },
                  },
                },
              },
            },
          },
          400: { description: 'File gambar tidak ada, format tidak didukung, atau field salah' },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
          403: { description: 'Peran tidak diizinkan (laoshi ditolak)' },
          413: { description: 'Ukuran gambar melebihi batas maksimum 4 MB' },
          502: { description: 'Gagal mengunggah gambar ke layanan penyimpanan Cloudinary' },
          503: { description: 'Layanan penyimpanan gambar Cloudinary belum dikonfigurasi' },
        },
      },
    },
    '/api/v1/analytics/overview': {
      get: {
        summary: 'Analytics Dashboard Overview (Admin / Pemilik / Laoshi tanpa finance)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            in: 'query',
            name: 'period',
            schema: { type: 'string', enum: ['3m', '6m', '12m'], default: '6m' },
          },
          { in: 'query', name: 'startDate', schema: { type: 'string', example: '2026-07-01' } },
          { in: 'query', name: 'endDate', schema: { type: 'string', example: '2026-12-31' } },
        ],
        responses: {
          200: { description: 'Data analytics overview berhasil diambil' },
          400: { description: 'Parameter query tidak valid' },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
        },
      },
    },
    '/api/v1/analytics/students': {
      get: {
        summary: 'Analytics Tren & Status Siswa (Admin / Pemilik / Laoshi)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Data analytics siswa berhasil diambil' } },
      },
    },
    '/api/v1/analytics/classes': {
      get: {
        summary: 'Analytics Okupansi Kelas & Beban Mengajar Laoshi (Admin / Pemilik / Laoshi)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Data analytics kelas berhasil diambil' } },
      },
    },
    '/api/v1/analytics/assessments': {
      get: {
        summary: 'Analytics Distribusi Skor & Validasi Penilaian (Admin / Pemilik / Laoshi)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Data analytics penilaian berhasil diambil' } },
      },
    },
    '/api/v1/analytics/reviews': {
      get: {
        summary: 'Analytics Rating & Sentimen Ulasan (Admin / Pemilik / Laoshi)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Data analytics ulasan berhasil diambil' } },
      },
    },
    '/api/v1/analytics/finance': {
      get: {
        summary: 'Analytics Arus Kas, Metode Pembayaran & Refund (Admin / Pemilik)',
        tags: ['Analytics'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Data analytics keuangan berhasil diambil' },
          403: { description: 'Role laoshi ditolak' },
        },
      },
    },
    '/api/v1/export/dataset': {
      get: {
        summary:
          'Download Seluruh Dataset Bersih (18 CSV dalam ZIP) untuk Data Science (Admin / Pemilik)',
        tags: ['Export'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'File ZIP berisi folder clean/*.csv',
            content: {
              'application/zip': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          401: { description: 'Token JWT tidak ada atau kedaluwarsa' },
          403: { description: 'Role laoshi ditolak' },
        },
      },
    },
  },
};

export const swaggerUiOptions: swaggerUi.SwaggerUiOptions = {
  customCssUrl: 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.1/swagger-ui.css',
  customJs: [
    'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.1/swagger-ui-bundle.js',
    'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.1/swagger-ui-standalone-preset.js',
  ],
  customCss: `
    html.dark-mode body {
      background: #14171a;
      color: #e4e6e6;
    }
    .swagger-ui .topbar .topbar-wrapper {
      justify-content: space-between;
    }
    .swagger-ui .topbar .dark-mode-toggle {
      margin-left: auto;
      display: flex;
      align-items: center;
    }
    .swagger-ui .topbar .dark-mode-toggle button {
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 4px;
    }
  `,
  customSiteTitle: 'Haoxing Core API - Swagger Docs',
};
