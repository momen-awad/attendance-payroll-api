import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { eq, and, between, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import {
  payrolls,
  payrollAdjustments,
  employees,
  attendanceDays,
  holidays,
} from '../../db/schema';
import { RunPayrollDto, CreateAdjustmentDto } from './dto';

@Injectable()
export class PayrollService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== حساب المرتبات ====================
  async runPayroll(companyId: number, dto: RunPayrollDto, calculatedBy: number) {
    const { month, year } = dto;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    // 1. جيب كل الموظفين النشطين
    const activeEmployees = await this.db
      .select()
      .from(employees)
      .where(and(
        eq(employees.companyId, companyId),
        eq(employees.isActive, true),
      ));

    if (activeEmployees.length === 0) {
      throw new BadRequestException('No active employees found');
    }

    // 2. جيب أيام العطل
    const companyHolidays = await this.db
      .select()
      .from(holidays)
      .where(and(
        eq(holidays.companyId, companyId),
        between(holidays.date, startDate, endDate),
      ));

    const holidayDates = new Set<string>(
      companyHolidays.map((h: any) => String(h.date)),
    );

    // 3. احسب أيام العمل في الشهر
    const workingDays = this.calculateWorkingDays(
      new Date(startDate),
      new Date(endDate),
      holidayDates,
    );

    // 4. احسب لكل موظف
    const results: any[] = [];
    const errors: any[] = [];

    for (const employee of activeEmployees) {
      try {
        const attendance = await this.db
          .select()
          .from(attendanceDays)
          .where(and(
            eq(attendanceDays.companyId, companyId),
            eq(attendanceDays.employeeId, employee.id),
            between(attendanceDays.date, startDate, endDate),
          ));

        const presentDays = attendance.filter(
          (a: any) => a.status === 'PRESENT' || a.status === 'LATE',
        ).length;

        const absentDays = workingDays - presentDays;

        const totalWorkMinutes = attendance.reduce(
          (sum: number, a: any) => sum + (a.totalWorkMinutes || 0), 0,
        );
        const totalHours = Math.round((totalWorkMinutes / 60) * 100) / 100;

        const totalOvertimeMinutes = attendance.reduce(
          (sum: number, a: any) => sum + (a.overtimeMinutes || 0), 0,
        );
        const overtimeHours = Math.round((totalOvertimeMinutes / 60) * 100) / 100;

        const totalLateMinutes = attendance.reduce(
          (sum: number, a: any) => sum + (a.lateMinutes || 0), 0,
        );

        const baseSalary = Number(employee.baseSalary);
        const hoursPerDay = Number(employee.hoursPerDay);
        const hourlyRate = workingDays > 0 ? baseSalary / (workingDays * hoursPerDay) : 0;
        const overtimeRate = Number(employee.overtimeRate);

        const overtimePay = Math.round(overtimeHours * hourlyRate * overtimeRate * 100) / 100;
        const lateDeductions = Math.round((totalLateMinutes / 60) * hourlyRate * 100) / 100;
        const dailyRate = workingDays > 0 ? baseSalary / workingDays : 0;
        const absentDeductions = Math.round(absentDays * dailyRate * 100) / 100;

        const grossSalary = Math.round((baseSalary + overtimePay) * 100) / 100;
        const totalDeductions = Math.round((lateDeductions + absentDeductions) * 100) / 100;
        const netSalary = Math.round((grossSalary - totalDeductions) * 100) / 100;

        const existingPayroll = await this.db
          .select()
          .from(payrolls)
          .where(and(
            eq(payrolls.companyId, companyId),
            eq(payrolls.employeeId, employee.id),
            eq(payrolls.month, month),
            eq(payrolls.year, year),
          ))
          .limit(1);

        const payrollData = {
          companyId,
          employeeId: employee.id,
          month,
          year,
          workingDays,
          actualWorkingDays: presentDays,
          absentDays,
          baseSalary: String(baseSalary),
          totalHours: String(totalHours),
          overtimeHours: String(overtimeHours),
          overtimePay: String(overtimePay),
          grossSalary: String(grossSalary),
          deductions: String(totalDeductions),
          lateDeductions: String(lateDeductions),
          netSalary: String(Math.max(0, netSalary)),
          paymentStatus: 'CALCULATED' as const,
          calculatedAt: new Date(),
        };

        if (existingPayroll.length > 0) {
          await this.db
            .update(payrolls)
            .set({ ...payrollData, updatedAt: new Date() })
            .where(eq(payrolls.id, existingPayroll[0].id));
        } else {
          await this.db
            .insert(payrolls)
            .values(payrollData);
        }

        results.push({
          employeeId: employee.id,
          employeeName: employee.name,
          netSalary: Math.max(0, netSalary),
          status: 'calculated',
        });
      } catch (error: any) {
        errors.push({
          employeeId: employee.id,
          employeeName: employee.name,
          error: error.message,
        });
      }
    }

    return {
      month,
      year,
      workingDays,
      totalEmployees: activeEmployees.length,
      calculated: results.length,
      failed: errors.length,
      results,
      errors,
    };
  }

  // ==================== إضافة تعديل على الراتب ====================
  async addAdjustment(companyId: number, dto: CreateAdjustmentDto, createdBy: number) {
    const [payroll] = await this.db
      .select()
      .from(payrolls)
      .where(and(
        eq(payrolls.id, dto.payrollId),
        eq(payrolls.companyId, companyId),
      ))
      .limit(1);

    if (!payroll) {
      throw new NotFoundException('Payroll not found');
    }

    if (payroll.paymentStatus === 'PAID') {
      throw new BadRequestException('Cannot adjust a paid payroll');
    }

    const [adjustment] = await this.db
      .insert(payrollAdjustments)
      .values({
        payrollId: dto.payrollId,
        type: dto.type,
        amount: String(dto.amount),
        reason: dto.reason,
        createdBy,
      })
      .returning();

    const isAddition = ['BONUS', 'COMMISSION', 'ALLOWANCE'].includes(dto.type);

    if (isAddition) {
      await this.db
        .update(payrolls)
        .set({
          bonuses: sql`${payrolls.bonuses}::numeric + ${dto.amount}`,
          netSalary: sql`${payrolls.netSalary}::numeric + ${dto.amount}`,
          updatedAt: new Date(),
        })
        .where(eq(payrolls.id, dto.payrollId));
    } else {
      await this.db
        .update(payrolls)
        .set({
          deductions: sql`${payrolls.deductions}::numeric + ${dto.amount}`,
          netSalary: sql`${payrolls.netSalary}::numeric - ${dto.amount}`,
          updatedAt: new Date(),
        })
        .where(eq(payrolls.id, dto.payrollId));
    }

    return adjustment;
  }

  // ==================== الموافقة والصرف ====================
  async approvePayroll(companyId: number, payrollId: number, approvedBy: number) {
    const [updated] = await this.db
      .update(payrolls)
      .set({
        paymentStatus: 'APPROVED',
        approvedBy,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(
        eq(payrolls.id, payrollId),
        eq(payrolls.companyId, companyId),
        eq(payrolls.paymentStatus, 'CALCULATED'),
      ))
      .returning();

    if (!updated) {
      throw new NotFoundException('Payroll not found or not in CALCULATED status');
    }

    return { message: 'Payroll approved', payroll: updated };
  }

  async markAsPaid(companyId: number, payrollId: number) {
    const [updated] = await this.db
      .update(payrolls)
      .set({
        paymentStatus: 'PAID',
        paidAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(
        eq(payrolls.id, payrollId),
        eq(payrolls.companyId, companyId),
        eq(payrolls.paymentStatus, 'APPROVED'),
      ))
      .returning();

    if (!updated) {
      throw new NotFoundException('Payroll not found or not in APPROVED status');
    }

    return { message: 'Payroll marked as paid', payroll: updated };
  }

  // ==================== عرض المرتبات ====================
  async getPayrolls(companyId: number, month: number, year: number) {
    return this.db
      .select({
        id: payrolls.id,
        employeeId: payrolls.employeeId,
        employeeName: employees.name,
        baseSalary: payrolls.baseSalary,
        grossSalary: payrolls.grossSalary,
        bonuses: payrolls.bonuses,
        deductions: payrolls.deductions,
        netSalary: payrolls.netSalary,
        paymentStatus: payrolls.paymentStatus,
        workingDays: payrolls.workingDays,
        actualWorkingDays: payrolls.actualWorkingDays,
        absentDays: payrolls.absentDays,
        overtimeHours: payrolls.overtimeHours,
      })
      .from(payrolls)
      .innerJoin(employees, eq(employees.id, payrolls.employeeId))
      .where(and(
        eq(payrolls.companyId, companyId),
        eq(payrolls.month, month),
        eq(payrolls.year, year),
      ))
      .orderBy(employees.name);
  }

  async getPayrollDetail(companyId: number, payrollId: number) {
    const [payroll] = await this.db
      .select()
      .from(payrolls)
      .where(and(
        eq(payrolls.id, payrollId),
        eq(payrolls.companyId, companyId),
      ))
      .limit(1);

    if (!payroll) {
      throw new NotFoundException('Payroll not found');
    }

    const adjustments = await this.db
      .select()
      .from(payrollAdjustments)
      .where(eq(payrollAdjustments.payrollId, payrollId));

    return { ...payroll, adjustments };
  }

  // ==================== Helper ====================
  private calculateWorkingDays(start: Date, end: Date, holidayDates: Set<string>): number {
    let count = 0;
    const current = new Date(start);

    while (current <= end) {
      const day = current.getDay();
      const dateStr = current.toISOString().split('T')[0];

      if (day !== 5 && day !== 6 && !holidayDates.has(dateStr)) {
        count++;
      }
      current.setDate(current.getDate() + 1);
    }

    return count;
  }
}
