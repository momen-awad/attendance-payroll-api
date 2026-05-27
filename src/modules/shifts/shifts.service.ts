import {
  Injectable,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { shifts, employeeShifts } from '../../db/schema';
import { CreateShiftDto, UpdateShiftDto, AssignShiftDto } from './dto';

@Injectable()
export class ShiftsService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  // ==================== CRUD للورديات ====================

  async create(companyId: number, dto: CreateShiftDto) {
    const [shift] = await this.db
      .insert(shifts)
      .values({
        companyId,
        name: dto.name,
        startTime: dto.startTime,
        endTime: dto.endTime,
        isOvernight: dto.isOvernight || false,
        breakDurationMinutes: dto.breakDurationMinutes || 0,
        gracePeriodMinutes: dto.gracePeriodMinutes || 15,
      })
      .returning();

    return shift;
  }

  async findAll(companyId: number) {
    return this.db
      .select()
      .from(shifts)
      .where(and(
        eq(shifts.companyId, companyId),
        eq(shifts.isActive, true),
      ))
      .orderBy(shifts.name);
  }

  async findOne(companyId: number, shiftId: number) {
    const [shift] = await this.db
      .select()
      .from(shifts)
      .where(and(
        eq(shifts.id, shiftId),
        eq(shifts.companyId, companyId),
      ))
      .limit(1);

    if (!shift) {
      throw new NotFoundException('Shift not found');
    }

    return shift;
  }

  async update(companyId: number, shiftId: number, dto: UpdateShiftDto) {
    await this.findOne(companyId, shiftId);

    const [updated] = await this.db
      .update(shifts)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(shifts.id, shiftId))
      .returning();

    return updated;
  }

  async remove(companyId: number, shiftId: number) {
    await this.findOne(companyId, shiftId);

    const [updated] = await this.db
      .update(shifts)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(shifts.id, shiftId))
      .returning();

    return { message: 'Shift deactivated', id: updated.id };
  }

  // ==================== تعيين الورديات للموظفين ====================

  async assignShift(companyId: number, dto: AssignShiftDto) {
    // تأكد إن الوردية تبع الشركة
    await this.findOne(companyId, dto.shiftId);

    // اقفل الوردية الحالية للموظف
    await this.db
      .update(employeeShifts)
      .set({
        isCurrent: false,
        effectiveTo: dto.effectiveFrom,
      })
      .where(and(
        eq(employeeShifts.employeeId, dto.employeeId),
        eq(employeeShifts.isCurrent, true),
      ));

    // عيّن الوردية الجديدة
    const [assignment] = await this.db
      .insert(employeeShifts)
      .values({
        employeeId: dto.employeeId,
        shiftId: dto.shiftId,
        effectiveFrom: dto.effectiveFrom,
        effectiveTo: dto.effectiveTo,
        isCurrent: true,
      })
      .returning();

    return assignment;
  }

  async getEmployeeShift(employeeId: number) {
    const [current] = await this.db
      .select()
      .from(employeeShifts)
      .where(and(
        eq(employeeShifts.employeeId, employeeId),
        eq(employeeShifts.isCurrent, true),
      ))
      .limit(1);

    return current || null;
  }

  async getEmployeeShiftHistory(employeeId: number) {
    return this.db
      .select()
      .from(employeeShifts)
      .where(eq(employeeShifts.employeeId, employeeId))
      .orderBy(sql`${employeeShifts.effectiveFrom} DESC`);
  }
}
