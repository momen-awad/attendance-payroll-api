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
import { AttendanceService } from './attendance.service';
import { CheckInDto, CheckOutDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Attendance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  @Post('check-in')
  @ApiOperation({ summary: 'Check in employee' })
  async checkIn(@Body() dto: CheckInDto, @Req() req: any) {
    return this.attendanceService.checkIn(req.user.companyId, dto);
  }

  @Post('check-out')
  @ApiOperation({ summary: 'Check out employee' })
  async checkOut(@Body() dto: CheckOutDto, @Req() req: any) {
    return this.attendanceService.checkOut(req.user.companyId, dto);
  }

  @Get('today')
  @ApiOperation({ summary: 'Get today attendance for all employees' })
  async getTodayAttendance(@Req() req: any) {
    return this.attendanceService.getTodayAttendance(req.user.companyId);
  }

  @Get('employee/:employeeId')
  @ApiOperation({ summary: 'Get employee attendance for a month' })
  @ApiQuery({ name: 'month', example: 1 })
  @ApiQuery({ name: 'year', example: 2024 })
  async getEmployeeAttendance(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Query('month', ParseIntPipe) month: number,
    @Query('year', ParseIntPipe) year: number,
    @Req() req: any,
  ) {
    return this.attendanceService.getEmployeeAttendance(
      req.user.companyId, employeeId, month, year,
    );
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get monthly attendance summary' })
  @ApiQuery({ name: 'month', example: 1 })
  @ApiQuery({ name: 'year', example: 2024 })
  async getMonthSummary(
    @Query('month', ParseIntPipe) month: number,
    @Query('year', ParseIntPipe) year: number,
    @Req() req: any,
  ) {
    return this.attendanceService.getMonthSummary(req.user.companyId, month, year);
  }
}
