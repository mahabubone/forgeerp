import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { validateConfig, redactedConfig } from './common/config-validation';
import { log } from './common/logging';
import { resolveEmailProvider } from './modules/email/email-provider';
import { resolvePaystationConfig } from './modules/integrations/payment-provider';
import { resolveGotismsConfig } from './modules/integrations/sms-provider';
import { startWorker, type WorkerRuntime } from './worker/runner';

async function bootstrap() {
  const config = validateConfig(process.env);
  // Fail fast when a configured provider is missing deployment credentials.
  resolveEmailProvider();
  if (config.paymentProvider === 'paystation_sim') resolvePaystationConfig();
  if (config.smsProvider === 'gotisms_sim') resolveGotismsConfig();
  log('info', 'configuration validated', redactedConfig(config));
  const app = await NestFactory.create(AppModule);

  const httpInstance = app.getHttpAdapter().getInstance();
  if (config.trustProxyHops > 0) {
    httpInstance.set('trust proxy', config.trustProxyHops);
  }
  httpInstance.disable('x-powered-by');
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: config.webOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (config.swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('ForgeERP API')
      .setDescription('ForgeERP REST API: organization, catalog, inventory, procurement, manufacturing, sales, finance, reporting, and platform modules')
      .setVersion('1.0.0')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  const port = config.port;
  await app.listen(port);
  console.log(`ForgeERP API listening on http://localhost:${port}/api/v1`);

  let workerRuntime: WorkerRuntime | null = null;
  if (config.workerEmbedded) {
    // Single free-tier web service mode: share the API process with the BullMQ worker.
    void startWorker()
      .then((runtime) => {
        workerRuntime = runtime;
      })
      .catch((error) => {
        log('error', 'embedded worker failed to start', {
          error: error instanceof Error ? error.message : 'unknown error',
        });
      });
  }

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log('info', `${signal} received; shutting down`);
    try {
      await workerRuntime?.close();
      await app.close();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void bootstrap();
