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
import { LeavesService } from './leaves.service';
import { CreateLeaveTypeDto, CreateLeaveRequestDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Leaves')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('leaves')
export class LeavesController {
  constructor(private leavesService: LeavesService) {}

  // أنواع الإجازات
  @Post('types')
  @ApiOperation({ summary: 'Create leave type' })
  async createLeaveType(@Body() dto: CreateLeaveTypeDto, @Req() req: any) {
    return this.leavesService.createLeaveType(req.user.companyId, dto);
  }

  @Get('types')
  @ApiOperation({ summary: 'Get all leave types' })
  async getLeaveTypes(@Req() req: any) {
    return this.leavesService.getLeaveTypes(req.user.companyId);
  }

  // طلبات الإجازات
  @Post('requests')
  @ApiOperation({ summary: 'Create leave request' })
  async createRequest(@Body() dto: CreateLeaveRequestDto, @Req() req: any) {
    return this.leavesService.createLeaveRequest(req.user.companyId, dto);
  }

  @Get('requests')
  @ApiOperation({ summary: 'Get leave requests' })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  async getRequests(@Req() req: any, @Query('status') status?: string) {
    return this.leavesService.getLeaveRequests(req.user.companyId, status);
  }

  @Post('requests/:id/approve')
  @ApiOperation({ summary: 'Approve leave request' })
  async approve(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.leavesService.approveLeave(req.user.companyId, id, req.user.id);
  }

  @Post('requests/:id/reject')
  @ApiOperation({ summary: 'Reject leave request' })
  async reject(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.leavesService.rejectLeave(req.user.companyId, id, req.user.id);
  }

  // رصيد الإجازات
  @Get('balance/:employeeId')
  @ApiOperation({ summary: 'Get employee leave balance' })
  @ApiQuery({ name: 'year', example: 2024 })
  async getBalance(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Query('year', ParseIntPipe) year: number,
    @Req() req: any,
  ) {
    return this.leavesService.getEmployeeBalance(req.user.companyId, employeeId, year);
  }
}
