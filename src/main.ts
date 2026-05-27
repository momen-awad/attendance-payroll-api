import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Security: بيحمي من هجمات معروفة زي XSS و Clickjacking
  app.use(helmet());

  // Compression: بيضغط الـ Response عشان يكون أسرع
  app.use(compression());

  // CORS: بيسمح للـ Frontend يتكلم مع الـ Backend
  app.enableCors({
    origin: process.env.NODE_ENV === 'production'
      ? ['https://yourdomain.com']
      : '*',
    credentials: true,
  });

  // Global Prefix: كل الـ Routes هتبدأ بـ /api/v1
  app.setGlobalPrefix(process.env.API_PREFIX || 'api/v1');

  // Validation: بيتأكد إن الـ Data صحيحة قبل ما توصل للـ Controller
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger: API Documentation
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Attendance & Payroll API')
      .setDescription('Multi-tenant Attendance and Payroll Management System')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`
  ┌─────────────────────────────────────────┐
  │                                         │
  │   🚀 Server running on port ${port}        │
  │   📚 Docs: http://localhost:${port}/docs   │
  │   🔧 ENV: ${process.env.NODE_ENV || 'development'}              │
  │                                         │
  └─────────────────────────────────────────┘
  `);
}

bootstrap();
