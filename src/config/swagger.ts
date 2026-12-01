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
  },
};

export const swaggerUiOptions: swaggerUi.SwaggerUiOptions = {
  customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css',
  customJs: [
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.js',
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.js',
  ],
  customSiteTitle: 'Haoxing Core API - Swagger Docs',
};
