import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { PayrollService } from './payroll.service';
import { RunPayrollDto, CreateAdjustmentDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Payroll')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private payrollService: PayrollService) {}

  @Post('run')
  @ApiOperation({ summary: 'Calculate payroll for all employees' })
  async runPayroll(@Body() dto: RunPayrollDto, @Req() req: any) {
    return this.payrollService.runPayroll(req.user.companyId, dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get payrolls for a month' })
  @ApiQuery({ name: 'month', example: 1 })
  @ApiQuery({ name: 'year', example: 2024 })
  async getPayrolls(
    @Query('month', ParseIntPipe) month: number,
    @Query('year', ParseIntPipe) year: number,
    @Req() req: any,
  ) {
    return this.payrollService.getPayrolls(req.user.companyId, month, year);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payroll detail with adjustments' })
  async getDetail(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.payrollService.getPayrollDetail(req.user.companyId, id);
  }

  @Post('adjustments')
  @ApiOperation({ summary: 'Add bonus or deduction to payroll' })
  async addAdjustment(@Body() dto: CreateAdjustmentDto, @Req() req: any) {
    return this.payrollService.addAdjustment(req.user.companyId, dto, req.user.id);
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve payroll' })
  async approve(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.payrollService.approvePayroll(req.user.companyId, id, req.user.id);
  }

  @Post(':id/pay')
  @ApiOperation({ summary: 'Mark payroll as paid' })
  async markAsPaid(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.payrollService.markAsPaid(req.user.companyId, id);
  }
}
