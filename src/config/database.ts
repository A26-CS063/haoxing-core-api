import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { recordDbQuery } from './request-context.js';

function createInstrumentedPrismaClient() {
  const connectionString = `${process.env.DATABASE_URL}`;
  const adapter = new PrismaPg({ connectionString });
  const baseClient = new PrismaClient({ adapter });

  return baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const startedAt = performance.now();
          try {
            return await query(args);
          } finally {
            recordDbQuery(performance.now() - startedAt);
          }
        },
      },
    },
  });
}

type InstrumentedPrismaClient = ReturnType<typeof createInstrumentedPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: InstrumentedPrismaClient;
};

export const prisma: InstrumentedPrismaClient =
  globalForPrisma.prisma ?? createInstrumentedPrismaClient();
globalForPrisma.prisma = prisma;
