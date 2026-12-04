import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { validateConfig, redactedConfig } from './common/config-validation';
import { log } from './common/logging';

async function bootstrap() {
  const config = validateConfig(process.env);
  log('info', 'configuration validated', redactedConfig(config));
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ForgeERP API')
    .setDescription('ForgeERP REST API: organization, catalog, inventory, procurement, manufacturing, sales, finance, reporting, and platform modules')
    .setVersion('1.0.0')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`ForgeERP API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
