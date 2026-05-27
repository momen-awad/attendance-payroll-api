import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { employees, salaryHistory } from '../../db/schema';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto';

@Injectable()
export class EmployeesService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== إنشاء موظف ====================
  async create(companyId: number, dto: CreateEmployeeDto) {
    // تأكد إن الكود مش مكرر في نفس الشركة
    if (dto.employeeCode) {
      const existing = await this.db
        .select({ id: employees.id })
        .from(employees)
        .where(and(
          eq(employees.companyId, companyId),
          eq(employees.employeeCode, dto.employeeCode),
        ))
        .limit(1);

      if (existing.length > 0) {
        throw new ConflictException('Employee code already exists in this company');
      }
    }

    // أنشئ الموظف واحفظ أول سجل في salary_history
    const result = await this.db.transaction(async (tx: any) => {
      const [employee] = await tx
        .insert(employees)
        .values({
          companyId,
          name: dto.name,
          employeeCode: dto.employeeCode,
          email: dto.email,
          phone: dto.phone,
          nationalId: dto.nationalId,
          baseSalary: String(dto.baseSalary),
          hoursPerDay: String(dto.hoursPerDay),
          overtimeRate: String(dto.overtimeRate),
          bankAccount: dto.bankAccount,
          hireDate: dto.hireDate,
          departmentId: dto.departmentId,
        })
        .returning();

      // سجّل الراتب في salary_history
      await tx
        .insert(salaryHistory)
        .values({
          employeeId: employee.id,
          baseSalary: String(dto.baseSalary),
          overtimeRate: String(dto.overtimeRate),
          effectiveFrom: dto.hireDate || new Date().toISOString().split('T')[0],
          changeReason: 'Initial salary on hire',
        });

      return employee;
    });

    return result;
  }

  // ==================== كل موظفين الشركة ====================
  async findAll(companyId: number, includeInactive: boolean = false) {
    const conditions = [eq(employees.companyId, companyId)];

    if (!includeInactive) {
      conditions.push(eq(employees.isActive, true));
    }

    return this.db
      .select()
      .from(employees)
      .where(and(...conditions))
      .orderBy(employees.name);
  }

  // ==================== موظف واحد ====================
  async findOne(companyId: number, employeeId: number) {
    const [employee] = await this.db
      .select()
      .from(employees)
      .where(and(
        eq(employees.id, employeeId),
        eq(employees.companyId, companyId),
      ))
      .limit(1);

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return employee;
  }

  // ==================== تعديل موظف ====================
  async update(companyId: number, employeeId: number, dto: UpdateEmployeeDto) {
    // تأكد إن الموظف موجود
    const existing = await this.findOne(companyId, employeeId);

    // لو الكود اتغير، تأكد إنه مش مكرر
    if (dto.employeeCode && dto.employeeCode !== existing.employeeCode) {
      const duplicate = await this.db
        .select({ id: employees.id })
        .from(employees)
        .where(and(
          eq(employees.companyId, companyId),
          eq(employees.employeeCode, dto.employeeCode),
        ))
        .limit(1);

      if (duplicate.length > 0) {
        throw new ConflictException('Employee code already exists');
      }
    }

    // لو الراتب اتغير، سجّل في salary_history
    const salaryChanged =
      dto.baseSalary !== undefined && String(dto.baseSalary) !== String(existing.baseSalary);
    const overtimeChanged =
      dto.overtimeRate !== undefined && String(dto.overtimeRate) !== String(existing.overtimeRate);

    const result = await this.db.transaction(async (tx: any) => {
      if (salaryChanged || overtimeChanged) {
        // اقفل السجل القديم
        await tx
          .update(salaryHistory)
          .set({ effectiveTo: new Date().toISOString().split('T')[0] })
          .where(and(
            eq(salaryHistory.employeeId, employeeId),
            sql`${salaryHistory.effectiveTo} IS NULL`,
          ));

        // سجّل الراتب الجديد
        await tx
          .insert(salaryHistory)
          .values({
            employeeId,
            baseSalary: String(dto.baseSalary ?? existing.baseSalary),
            overtimeRate: String(dto.overtimeRate ?? existing.overtimeRate),
            effectiveFrom: new Date().toISOString().split('T')[0],
            changeReason: 'Salary updated',
          });
      }

      // حدّث الموظف
      const updateData: any = { updatedAt: new Date() };
      if (dto.name !== undefined) updateData.name = dto.name;
      if (dto.employeeCode !== undefined) updateData.employeeCode = dto.employeeCode;
      if (dto.email !== undefined) updateData.email = dto.email;
      if (dto.phone !== undefined) updateData.phone = dto.phone;
      if (dto.nationalId !== undefined) updateData.nationalId = dto.nationalId;
      if (dto.baseSalary !== undefined) updateData.baseSalary = String(dto.baseSalary);
      if (dto.hoursPerDay !== undefined) updateData.hoursPerDay = String(dto.hoursPerDay);
      if (dto.overtimeRate !== undefined) updateData.overtimeRate = String(dto.overtimeRate);
      if (dto.bankAccount !== undefined) updateData.bankAccount = dto.bankAccount;
      if (dto.hireDate !== undefined) updateData.hireDate = dto.hireDate;
      if (dto.terminationDate !== undefined) updateData.terminationDate = dto.terminationDate;
      if (dto.departmentId !== undefined) updateData.departmentId = dto.departmentId;
      if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

      const [updated] = await tx
        .update(employees)
        .set(updateData)
        .where(eq(employees.id, employeeId))
        .returning();

      return updated;
    });

    return result;
  }

  // ==================== حذف (Soft Delete) ====================
  async remove(companyId: number, employeeId: number) {
    await this.findOne(companyId, employeeId);

    const [updated] = await this.db
      .update(employees)
      .set({
        isActive: false,
        terminationDate: new Date().toISOString().split('T')[0],
        updatedAt: new Date(),
      })
      .where(eq(employees.id, employeeId))
      .returning();

    return { message: 'Employee deactivated successfully', id: updated.id };
  }

  // ==================== تاريخ الرواتب ====================
  async getSalaryHistory(companyId: number, employeeId: number) {
    await this.findOne(companyId, employeeId);

    return this.db
      .select()
      .from(salaryHistory)
      .where(eq(salaryHistory.employeeId, employeeId))
      .orderBy(sql`${salaryHistory.effectiveFrom} DESC`);
  }
}
