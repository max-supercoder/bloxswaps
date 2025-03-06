// Import Prisma client
import { PrismaClient } from '@prisma/client';

// Initialize Prisma client with logging configuration
export const prisma = new PrismaClient();

// Test database connection on startup
prisma.$connect()
    .then(() => {
        console.log('✅ Database connected successfully');
    })
    .catch((e: Error) => {
        console.error('❌ Database connection failed:', e);
        // Consider process.exit(1) for critical connection failures
    });
