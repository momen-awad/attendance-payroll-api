import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { companies } from '../../db/schema';
import { CreateCompanyDto, UpdateCompanyDto } from './dto';

@Injectable()
export class CompaniesService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== إنشاء شركة ====================
  async create(dto: CreateCompanyDto) {
    const [company] = await this.db
      .insert(companies)
      .values({
        name: dto.name,
        timezone: dto.timezone || 'UTC',
        currency: dto.currency || 'EGP',
        phone: dto.phone,
        address: dto.address,
        maxEmployees: dto.maxEmployees,
      })
      .returning();

    return company;
  }

  // ==================== جيب كل الشركات (Super Admin بس) ====================
  async findAll() {
    return this.db
      .select()
      .from(companies)
      .where(isNull(companies.deletedAt));
  }

  // ==================== جيب شركة واحدة ====================
  async findOne(companyId: number, requestingUserCompanyId: number, role: string) {
    // لو مش Super Admin، يشوف شركته بس
    if (role !== 'SUPER_ADMIN' && companyId !== requestingUserCompanyId) {
      throw new ForbiddenException('You can only view your own company');
    }

    const [company] = await this.db
      .select()
      .from(companies)
      .where(and(
        eq(companies.id, companyId),
        isNull(companies.deletedAt),
      ))
      .limit(1);

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return company;
  }

  // ==================== تعديل شركة ====================
  async update(
    companyId: number,
    dto: UpdateCompanyDto,
    requestingUserCompanyId: number,
    role: string,
  ) {
    // لو مش Super Admin، يعدّل شركته بس
    if (role !== 'SUPER_ADMIN' && companyId !== requestingUserCompanyId) {
      throw new ForbiddenException('You can only update your own company');
    }

    // تأكد إن الشركة موجودة
    const [existing] = await this.db
      .select({ id: companies.id })
      .from(companies)
      .where(and(
        eq(companies.id, companyId),
        isNull(companies.deletedAt),
      ))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Company not found');
    }

    // عدّل
    const [updated] = await this.db
      .update(companies)
      .set({
        ...dto,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, companyId))
      .returning();

    return updated;
  }

  // ==================== حذف شركة (Soft Delete) ====================
  async remove(companyId: number, role: string) {
    // Super Admin بس يقدر يحذف شركة
    if (role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only super admins can delete companies');
    }

    const [existing] = await this.db
      .select({ id: companies.id })
      .from(companies)
      .where(and(
        eq(companies.id, companyId),
        isNull(companies.deletedAt),
      ))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Company not found');
    }

    // Soft Delete: مش بنمسح، بنحط تاريخ الحذف
    const [deleted] = await this.db
      .update(companies)
      .set({
        deletedAt: new Date(),
        isActive: false,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, companyId))
      .returning();

    return { message: 'Company deleted successfully', id: deleted.id };
  }
}
