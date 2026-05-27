import {
  Injectable,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../../db/db.module';
import { departments } from '../../db/schema';
import { CreateDepartmentDto, UpdateDepartmentDto } from './dto';

@Injectable()
export class DepartmentsService {
  constructor(@Inject(DATABASE_CONNECTION) private db: any) {}

  async create(companyId: number, dto: CreateDepartmentDto) {
    const [department] = await this.db
      .insert(departments)
      .values({
        companyId,
        name: dto.name,
        parentDepartmentId: dto.parentDepartmentId,
      })
      .returning();

    return department;
  }

  async findAll(companyId: number) {
    return this.db
      .select()
      .from(departments)
      .where(and(
        eq(departments.companyId, companyId),
        eq(departments.isActive, true),
      ))
      .orderBy(departments.name);
  }

  async findOne(companyId: number, departmentId: number) {
    const [department] = await this.db
      .select()
      .from(departments)
      .where(and(
        eq(departments.id, departmentId),
        eq(departments.companyId, companyId),
      ))
      .limit(1);

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    return department;
  }

  async update(companyId: number, departmentId: number, dto: UpdateDepartmentDto) {
    await this.findOne(companyId, departmentId);

    const [updated] = await this.db
      .update(departments)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(departments.id, departmentId))
      .returning();

    return updated;
  }

  async remove(companyId: number, departmentId: number) {
    await this.findOne(companyId, departmentId);

    const [updated] = await this.db
      .update(departments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(departments.id, departmentId))
      .returning();

    return { message: 'Department deactivated', id: updated.id };
  }
}
