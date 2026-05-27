import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { eq, and, sql, between } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import {
  attendanceDays,
  attendanceSessions,
  employees,
  shifts,
  employeeShifts,
} from '../../db/schema';
import { CheckInDto, CheckOutDto } from './dto';

@Injectable()
export class AttendanceService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== تسجيل حضور ====================
  async checkIn(companyId: number, dto: CheckInDto) {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    // 1. تأكد إن الموظف تبع الشركة
    const [employee] = await this.db
      .select()
      .from(employees)
      .where(and(
        eq(employees.id, dto.employeeId),
        eq(employees.companyId, companyId),
        eq(employees.isActive, true),
      ))
      .limit(1);

    if (!employee) {
      throw new NotFoundException('Employee not found or inactive');
    }

    // 2. جيب الوردية
    let shiftId = dto.shiftId || null;
    let shiftData: any = null;

    if (!shiftId) {
      const [currentShift] = await this.db
        .select()
        .from(employeeShifts)
        .where(and(
          eq(employeeShifts.employeeId, dto.employeeId),
          eq(employeeShifts.isCurrent, true),
        ))
        .limit(1);

      if (currentShift) {
        shiftId = currentShift.shiftId;
      }
    }

    if (shiftId) {
      const [shift] = await this.db
        .select()
        .from(shifts)
        .where(eq(shifts.id, shiftId))
        .limit(1);

      shiftData = shift || null;
    }

    // 3. تأكد مفيش Session مفتوحة
    const [existingDay] = await this.db
      .select()
      .from(attendanceDays)
      .where(and(
        eq(attendanceDays.companyId, companyId),
        eq(attendanceDays.employeeId, dto.employeeId),
        eq(attendanceDays.date, today),
      ))
      .limit(1);

    if (existingDay) {
      const [openSession] = await this.db
        .select()
        .from(attendanceSessions)
        .where(and(
          eq(attendanceSessions.attendanceDayId, existingDay.id),
          sql`${attendanceSessions.checkOutTime} IS NULL`,
        ))
        .limit(1);

      if (openSession) {
        throw new BadRequestException('Employee already checked in. Please check out first');
      }
    }

    // 4. احسب التأخير
    let lateMinutes = 0;
    if (shiftData && shiftData.startTime) {
      const timeStr = String(shiftData.startTime);
      const [hours, minutes] = timeStr.split(':').map(Number);
      const shiftStart = new Date();
      shiftStart.setHours(hours, minutes, 0, 0);

      const gracePeriod = shiftData.gracePeriodMinutes || 15;
      const diffMs = now.getTime() - shiftStart.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);

      if (diffMinutes > gracePeriod) {
        lateMinutes = diffMinutes;
      }
    }

    // 5. أنشئ أو حدّث AttendanceDay + أنشئ Session
    const result = await this.db.transaction(async (tx: any) => {
      let dayRecord: any;

      if (existingDay) {
        dayRecord = existingDay;
      } else {
        [dayRecord] = await tx
          .insert(attendanceDays)
          .values({
            companyId,
            employeeId: dto.employeeId,
            shiftId,
            date: today,
            status: lateMinutes > 0 ? 'LATE' : 'PRESENT',
            lateMinutes,
            firstCheckIn: now,
            source: dto.source,
          })
          .returning();
      }

      const [session] = await tx
        .insert(attendanceSessions)
        .values({
          attendanceDayId: dayRecord.id,
          checkInTime: now,
          source: dto.source,
          checkInLatitude: dto.latitude ? String(dto.latitude) : null,
          checkInLongitude: dto.longitude ? String(dto.longitude) : null,
        })
        .returning();

      return { day: dayRecord, session };
    });

    return {
      message: 'Checked in successfully',
      ...result,
    };
  }

  // ==================== تسجيل انصراف ====================
  async checkOut(companyId: number, dto: CheckOutDto) {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    // 1. جيب سجل اليوم
    const [dayRecord] = await this.db
      .select()
      .from(attendanceDays)
      .where(and(
        eq(attendanceDays.companyId, companyId),
        eq(attendanceDays.employeeId, dto.employeeId),
        eq(attendanceDays.date, today),
      ))
      .limit(1);

    if (!dayRecord) {
      throw new BadRequestException('Employee has not checked in today');
    }

    // 2. جيب آخر Session مفتوحة
    const [openSession] = await this.db
      .select()
      .from(attendanceSessions)
      .where(and(
        eq(attendanceSessions.attendanceDayId, dayRecord.id),
        sql`${attendanceSessions.checkOutTime} IS NULL`,
      ))
      .limit(1);

    if (!openSession) {
      throw new BadRequestException('No open session found. Employee needs to check in first');
    }

    // 3. احسب ساعات العمل للـ Session
    const checkInTime = new Date(openSession.checkInTime);
    const workMinutes = Math.floor((now.getTime() - checkInTime.getTime()) / 60000);

    // 4. حدّث الـ Session
    await this.db
      .update(attendanceSessions)
      .set({
        checkOutTime: now,
        workMinutes,
        checkOutLatitude: dto.latitude ? String(dto.latitude) : null,
        checkOutLongitude: dto.longitude ? String(dto.longitude) : null,
        updatedAt: new Date(),
      })
      .where(eq(attendanceSessions.id, openSession.id));

    // 5. احسب إجمالي ساعات العمل لليوم
    const allSessions = await this.db
      .select()
      .from(attendanceSessions)
      .where(eq(attendanceSessions.attendanceDayId, dayRecord.id));

    let totalWorkMinutes = 0;
    for (const session of allSessions) {
      if (session.id === openSession.id) {
        totalWorkMinutes += workMinutes;
      } else if (session.workMinutes) {
        totalWorkMinutes += session.workMinutes;
      }
    }

    // 6. احسب الأوفرتايم
    const [employee] = await this.db
      .select()
      .from(employees)
      .where(eq(employees.id, dto.employeeId))
      .limit(1);

    const expectedMinutes = Number(employee.hoursPerDay) * 60;
    const overtimeMinutes = Math.max(0, totalWorkMinutes - expectedMinutes);

    // 7. حدّث سجل اليوم
    const [updatedDay] = await this.db
      .update(attendanceDays)
      .set({
        totalWorkMinutes,
        overtimeMinutes,
        lastCheckOut: now,
        updatedAt: new Date(),
      })
      .where(eq(attendanceDays.id, dayRecord.id))
      .returning();

    return {
      message: 'Checked out successfully',
      day: updatedDay,
      sessionWorkMinutes: workMinutes,
      totalWorkMinutes,
      overtimeMinutes,
    };
  }

  // ==================== حضور اليوم ====================
  async getTodayAttendance(companyId: number) {
    const today = new Date().toISOString().split('T')[0];

    return this.db
      .select({
        id: attendanceDays.id,
        employeeId: attendanceDays.employeeId,
        employeeName: employees.name,
        date: attendanceDays.date,
        status: attendanceDays.status,
        totalWorkMinutes: attendanceDays.totalWorkMinutes,
        lateMinutes: attendanceDays.lateMinutes,
        overtimeMinutes: attendanceDays.overtimeMinutes,
        firstCheckIn: attendanceDays.firstCheckIn,
        lastCheckOut: attendanceDays.lastCheckOut,
      })
      .from(attendanceDays)
      .innerJoin(employees, eq(employees.id, attendanceDays.employeeId))
      .where(and(
        eq(attendanceDays.companyId, companyId),
        eq(attendanceDays.date, today),
      ))
      .orderBy(employees.name);
  }

  // ==================== حضور موظف لشهر معين ====================
  async getEmployeeAttendance(
    companyId: number,
    employeeId: number,
    month: number,
    year: number,
  ) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    const days = await this.db
      .select()
      .from(attendanceDays)
      .where(and(
        eq(attendanceDays.companyId, companyId),
        eq(attendanceDays.employeeId, employeeId),
        between(attendanceDays.date, startDate, endDate),
      ))
      .orderBy(attendanceDays.date);

    const result: any[] = [];
    for (const day of days) {
      const sessions = await this.db
        .select()
        .from(attendanceSessions)
        .where(eq(attendanceSessions.attendanceDayId, day.id))
        .orderBy(attendanceSessions.checkInTime);

      result.push({ ...day, sessions });
    }

    return result;
  }

  // ==================== ملخص الحضور لشهر ====================
  async getMonthSummary(companyId: number, month: number, year: number) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];

    return this.db
      .select({
        employeeId: attendanceDays.employeeId,
        employeeName: employees.name,
        totalDays: sql<number>`COUNT(*)::int`,
        presentDays: sql<number>`COUNT(CASE WHEN ${attendanceDays.status} = 'PRESENT' THEN 1 END)::int`,
        lateDays: sql<number>`COUNT(CASE WHEN ${attendanceDays.status} = 'LATE' THEN 1 END)::int`,
        absentDays: sql<number>`COUNT(CASE WHEN ${attendanceDays.status} = 'ABSENT' THEN 1 END)::int`,
        totalWorkMinutes: sql<number>`COALESCE(SUM(${attendanceDays.totalWorkMinutes}), 0)::int`,
        totalLateMinutes: sql<number>`COALESCE(SUM(${attendanceDays.lateMinutes}), 0)::int`,
        totalOvertimeMinutes: sql<number>`COALESCE(SUM(${attendanceDays.overtimeMinutes}), 0)::int`,
      })
      .from(attendanceDays)
      .innerJoin(employees, eq(employees.id, attendanceDays.employeeId))
      .where(and(
        eq(attendanceDays.companyId, companyId),
        between(attendanceDays.date, startDate, endDate),
      ))
      .groupBy(attendanceDays.employeeId, employees.name)
      .orderBy(employees.name);
  }
}
