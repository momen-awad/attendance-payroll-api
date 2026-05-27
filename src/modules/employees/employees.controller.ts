import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Employees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new employee' })
  async create(@Body() dto: CreateEmployeeDto, @Req() req: any) {
    return this.employeesService.create(req.user.companyId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all employees' })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  async findAll(
    @Req() req: any,
    @Query('includeInactive') includeInactive?: boolean,
  ) {
    return this.employeesService.findAll(req.user.companyId, includeInactive);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get employee by ID' })
  async findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.employeesService.findOne(req.user.companyId, id);
  }

  @Get(':id/salary-history')
  @ApiOperation({ summary: 'Get employee salary history' })
  async getSalaryHistory(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.employeesService.getSalaryHistory(req.user.companyId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update employee' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEmployeeDto,
    @Req() req: any,
  ) {
    return this.employeesService.update(req.user.companyId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate employee (soft delete)' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.employeesService.remove(req.user.companyId, id);
  }
}
