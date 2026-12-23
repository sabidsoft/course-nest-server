import 'dotenv/config';
import app from './app.js';
import prisma from './config/prisma.js';

const port = Number(process.env.PORT ?? 5000);

async function startServer() {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    console.log('Database connection successful');

    app.listen(port, '0.0.0.0', () => {
      console.log(`CourseNest API is running on port ${port}`);
    });
  } catch (error) {
    console.error(
      'Server startup failed:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    await prisma.$disconnect();
    process.exit(1);
  }
}

void startServer();