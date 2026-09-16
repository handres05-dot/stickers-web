import { PrismaClient } from "@prisma/client";

// Una sola instancia entre recargas en desarrollo: sin esto, cada recarga
// abre una conexión nueva y acaba agotando el pool.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
