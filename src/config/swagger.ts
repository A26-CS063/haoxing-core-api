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
        summary: 'Login Akun (Admin / Pemilik)',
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
    },
    '/api/v1/programs/periods': {
      get: {
        summary: 'Mengambil Daftar Periode Kelas (Admin / Pemilik)',
        tags: ['Programs'],
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Daftar periode berhasil diambil' } },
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
