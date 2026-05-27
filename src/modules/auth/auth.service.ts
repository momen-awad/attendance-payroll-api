import {
  Injectable,
  Inject,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { companies, users } from '../../db/schema';
import { RegisterDto, LoginDto } from './dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION) private db: any,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // ==================== Register ====================
  async register(dto: RegisterDto) {
    // 1. تأكد إن الإيميل مش موجود
    const existingUser = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, dto.email))
      .limit(1);

    if (existingUser.length > 0) {
      throw new ConflictException('Email already registered');
    }

    // 2. شفّر الباسورد
    const saltRounds = Number(this.configService.get('BCRYPT_SALT_ROUNDS')) || 12;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    // 3. أنشئ الشركة والـ User في Transaction واحدة
    const result = await this.db.transaction(async (tx: any) => {
      const [newCompany] = await tx
        .insert(companies)
        .values({
          name: dto.companyName,
          timezone: dto.timezone || 'UTC',
          phone: dto.phone,
        })
        .returning();

      const [newUser] = await tx
        .insert(users)
        .values({
          companyId: newCompany.id,
          name: dto.name,
          email: dto.email,
          passwordHash: passwordHash,
          role: 'COMPANY_ADMIN',
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          companyId: users.companyId,
        });

      return { company: newCompany, user: newUser };
    });

    // 4. أنشئ الـ Tokens
    const tokens = await this.generateTokens(result.user);

    // 5. احفظ الـ Refresh Token
    await this.saveRefreshToken(result.user.id, tokens.refreshToken);

    return {
      user: result.user,
      company: {
        id: result.company.id,
        name: result.company.name,
      },
      ...tokens,
    };
  }

  // ==================== Login ====================
  async login(dto: LoginDto) {
    // 1. دوّر على الـ User
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, dto.email))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 2. تأكد إن الحساب مش مقفول
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new ForbiddenException('Account is locked. Try again later');
    }

    // 3. تأكد إن الحساب فعّال
    if (!user.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    // 4. قارن الباسورد
    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isPasswordValid) {
      await this.handleFailedLogin(user.id, user.failedLoginAttempts);
      throw new UnauthorizedException('Invalid email or password');
    }

    // 5. نجح الدخول → صفّر المحاولات الفاشلة
    await this.db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, user.id));

    // 6. أنشئ الـ Tokens
    const tokens = await this.generateTokens({
      id: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    // 7. احفظ الـ Refresh Token
    await this.saveRefreshToken(user.id, tokens.refreshToken);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
      ...tokens,
    };
  }

  // ==================== Refresh Token ====================
  async refreshTokens(userId: number, refreshToken: string) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Access denied');
    }

    const isTokenValid = await bcrypt.compare(refreshToken, user.refreshToken);

    if (!isTokenValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = await this.generateTokens({
      id: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    await this.saveRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  // ==================== Logout ====================
  async logout(userId: number) {
    await this.db
      .update(users)
      .set({ refreshToken: null })
      .where(eq(users.id, userId));

    return { message: 'Logged out successfully' };
  }

  // ==================== Helper Methods ====================

  private async generateTokens(user: {
    id: number;
    email: string;
    role: string;
    companyId: number;
  }) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };

    const jwtSecret = this.configService.get<string>('JWT_SECRET');
    const jwtRefreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET');
    const jwtExpiresIn = this.configService.get<string>('JWT_EXPIRES_IN') || '15m';
    const jwtRefreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: jwtSecret,
        expiresIn: jwtExpiresIn as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: jwtRefreshSecret,
        expiresIn: jwtRefreshExpiresIn as any,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async saveRefreshToken(userId: number, refreshToken: string) {
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    await this.db
      .update(users)
      .set({ refreshToken: hashedToken })
      .where(eq(users.id, userId));
  }

  private async handleFailedLogin(userId: number, currentAttempts: number) {
    const newAttempts = currentAttempts + 1;
    const updateData: any = { failedLoginAttempts: newAttempts };

    if (newAttempts >= 5) {
      const lockUntil = new Date();
      lockUntil.setMinutes(lockUntil.getMinutes() + 15);
      updateData.lockedUntil = lockUntil;
      updateData.failedLoginAttempts = 0;
    }

    await this.db
      .update(users)
      .set(updateData)
      .where(eq(users.id, userId));
  }
}
