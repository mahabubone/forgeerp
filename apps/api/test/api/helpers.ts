import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';

export class CookieJar {
  private cookie: string | undefined;

  capture(response: Response): void {
    const setCookie = response.headers.get('set-cookie');
    if (!setCookie) return;
    this.cookie = setCookie.split(';')[0];
  }

  header(): Record<string, string> {
    return this.cookie ? { Cookie: this.cookie } : {};
  }
}

export async function createTestApp(): Promise<{
  app: INestApplication;
  base: string;
}> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(0);
  const address = app.getHttpServer().address();
  const port = address && typeof address === 'object' ? address.port : 3000;
  return { app, base: `http://127.0.0.1:${port}/api/v1` };
}
