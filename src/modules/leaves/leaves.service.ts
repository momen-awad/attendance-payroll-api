import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { leaveTypes, leaveRequests, leaveBalances, employees } from '../../db/schema';
import { CreateLeaveTypeDto, CreateLeaveRequestDto } from './dto';

@Injectable()
export class LeavesService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== أنواع الإجازات ====================

  async createLeaveType(companyId: number, dto: CreateLeaveTypeDto) {
    const [type] = await this.db
      .insert(leaveTypes)
      .values({
        companyId,
        name: dto.name,
        daysPerYear: dto.daysPerYear,
        isPaid: dto.isPaid ?? true,
      })
      .returning();

    return type;
  }

  async getLeaveTypes(companyId: number) {
    return this.db
      .select()
      .from(leaveTypes)
      .where(and(
        eq(leaveTypes.companyId, companyId),
        eq(leaveTypes.isActive, true),
      ));
  }

  // ==================== طلبات الإجازات ====================

  async createLeaveRequest(companyId: number, dto: CreateLeaveRequestDto) {
    // 1. تأكد إن الموظف تبع الشركة
    const [employee] = await this.db
      .select()
      .from(employees)
      .where(and(
        eq(employees.id, dto.employeeId),
        eq(employees.companyId, companyId),
      ))
      .limit(1);

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    // 2. تأكد إن نوع الإجازة تبع الشركة
    const [type] = await this.db
      .select()
      .from(leaveTypes)
      .where(and(
        eq(leaveTypes.id, dto.leaveTypeId),
        eq(leaveTypes.companyId, companyId),
      ))
      .limit(1);

    if (!type) {
      throw new NotFoundException('Leave type not found');
    }

    // 3. احسب عدد الأيام
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);

    if (end < start) {
      throw new BadRequestException('End date must be after start date');
    }

    const totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // 4. تأكد من الرصيد
    const year = start.getFullYear();
    let [balance] = await this.db
      .select()
      .from(leaveBalances)
      .where(and(
        eq(leaveBalances.employeeId, dto.employeeId),
        eq(leaveBalances.leaveTypeId, dto.leaveTypeId),
        eq(leaveBalances.year, year),
      ))
      .limit(1);

    // لو مفيش رصيد، أنشئ واحد
    if (!balance) {
      [balance] = await this.db
        .insert(leaveBalances)
        .values({
          employeeId: dto.employeeId,
          leaveTypeId: dto.leaveTypeId,
          year,
          totalDays: String(type.daysPerYear),
          usedDays: '0',
          remainingDays: String(type.daysPerYear),
        })
        .returning();
    }

    const remaining = Number(balance.remainingDays);
    if (totalDays > remaining) {
      throw new BadRequestException(
        `Insufficient leave balance. Remaining: ${remaining} days, Requested: ${totalDays} days`,
      );
    }

    // 5. أنشئ الطلب
    const [request] = await this.db
      .insert(leaveRequests)
      .values({
        companyId,
        employeeId: dto.employeeId,
        leaveTypeId: dto.leaveTypeId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        totalDays: String(totalDays),
        reason: dto.reason,
        status: 'PENDING',
      })
      .returning();

    return request;
  }

  // ==================== موافقة / رفض ====================

  async approveLeave(companyId: number, requestId: number, approvedBy: number) {
    const [request] = await this.db
      .select()
      .from(leaveRequests)
      .where(and(
        eq(leaveRequests.id, requestId),
        eq(leaveRequests.companyId, companyId),
        eq(leaveRequests.status, 'PENDING'),
      ))
      .limit(1);

    if (!request) {
      throw new NotFoundException('Leave request not found or already processed');
    }

    // Transaction: وافق + خصم من الرصيد
    const result = await this.db.transaction(async (tx: any) => {
      // وافق على الطلب
      const [updated] = await tx
        .update(leaveRequests)
        .set({
          status: 'APPROVED',
          approvedBy,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(leaveRequests.id, requestId))
        .returning();

      // خصم من الرصيد
      const year = new Date(request.startDate).getFullYear();
      const totalDays = Number(request.totalDays);

      await tx
        .update(leaveBalances)
        .set({
          usedDays: sql`${leaveBalances.usedDays}::numeric + ${totalDays}`,
          remainingDays: sql`${leaveBalances.remainingDays}::numeric - ${totalDays}`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(leaveBalances.employeeId, request.employeeId),
          eq(leaveBalances.leaveTypeId, request.leaveTypeId),
          eq(leaveBalances.year, year),
        ));

      return updated;
    });

    return { message: 'Leave approved', request: result };
  }

  async rejectLeave(companyId: number, requestId: number, approvedBy: number) {
    const [updated] = await this.db
      .update(leaveRequests)
      .set({
        status: 'REJECTED',
        approvedBy,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(
        eq(leaveRequests.id, requestId),
        eq(leaveRequests.companyId, companyId),
        eq(leaveRequests.status, 'PENDING'),
      ))
      .returning();

    if (!updated) {
      throw new NotFoundException('Leave request not found or already processed');
    }

    return { message: 'Leave rejected', request: updated };
  }

  // ==================== عرض الطلبات ====================

  async getLeaveRequests(companyId: number, status?: string) {
    const conditions = [eq(leaveRequests.companyId, companyId)];

    if (status) {
      conditions.push(eq(leaveRequests.status, status as any));
    }

    return this.db
      .select({
        id: leaveRequests.id,
        employeeId: leaveRequests.employeeId,
        employeeName: employees.name,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        totalDays: leaveRequests.totalDays,
        status: leaveRequests.status,
        reason: leaveRequests.reason,
        createdAt: leaveRequests.createdAt,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(employees.id, leaveRequests.employeeId))
      .where(and(...conditions))
      .orderBy(sql`${leaveRequests.createdAt} DESC`);
  }

  async getEmployeeBalance(companyId: number, employeeId: number, year: number) {
    return this.db
      .select({
        leaveTypeName: leaveTypes.name,
        totalDays: leaveBalances.totalDays,
        usedDays: leaveBalances.usedDays,
        remainingDays: leaveBalances.remainingDays,
      })
      .from(leaveBalances)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveBalances.leaveTypeId))
      .where(and(
        eq(leaveBalances.employeeId, employeeId),
        eq(leaveBalances.year, year),
      ));
  }
}
