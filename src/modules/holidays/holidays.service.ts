import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { holidays } from '../../db/schema';
import { CreateHolidayDto } from './dto';

@Injectable()
export class HolidaysService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  async create(companyId: number, dto: CreateHolidayDto) {
    const existing = await this.db
      .select()
      .from(holidays)
      .where(and(
        eq(holidays.companyId, companyId),
        eq(holidays.date, dto.date),
      ))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException('A holiday already exists on this date');
    }

    const [holiday] = await this.db
      .insert(holidays)
      .values({
        companyId,
        name: dto.name,
        date: dto.date,
        isRecurring: dto.isRecurring || false,
      })
      .returning();

    return holiday;
  }

  async findAll(companyId: number, year?: number) {
    if (year) {
      return this.db
        .select()
        .from(holidays)
        .where(and(
          eq(holidays.companyId, companyId),
          sql`EXTRACT(YEAR FROM ${holidays.date}::date) = ${year}`,
        ))
        .orderBy(holidays.date);
    }

    return this.db
      .select()
      .from(holidays)
      .where(eq(holidays.companyId, companyId))
      .orderBy(holidays.date);
  }

  async remove(companyId: number, holidayId: number) {
    const [deleted] = await this.db
      .delete(holidays)
      .where(and(
        eq(holidays.id, holidayId),
        eq(holidays.companyId, companyId),
      ))
      .returning();

    if (!deleted) {
      throw new NotFoundException('Holiday not found');
    }

    return { message: 'Holiday deleted', id: deleted.id };
  }
}
