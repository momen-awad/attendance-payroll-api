import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ShiftsService } from './shifts.service';
import { CreateShiftDto, UpdateShiftDto, AssignShiftDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Shifts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('shifts')
export class ShiftsController {
  constructor(private shiftsService: ShiftsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a shift' })
  async create(@Body() dto: CreateShiftDto, @Req() req: any) {
    return this.shiftsService.create(req.user.companyId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all shifts' })
  async findAll(@Req() req: any) {
    return this.shiftsService.findAll(req.user.companyId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get shift by ID' })
  async findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.shiftsService.findOne(req.user.companyId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update shift' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShiftDto,
    @Req() req: any,
  ) {
    return this.shiftsService.update(req.user.companyId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate shift' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.shiftsService.remove(req.user.companyId, id);
  }

  @Post('assign')
  @ApiOperation({ summary: 'Assign shift to employee' })
  async assignShift(@Body() dto: AssignShiftDto, @Req() req: any) {
    return this.shiftsService.assignShift(req.user.companyId, dto);
  }

  @Get('employee/:employeeId/current')
  @ApiOperation({ summary: 'Get employee current shift' })
  async getEmployeeShift(@Param('employeeId', ParseIntPipe) employeeId: number) {
    return this.shiftsService.getEmployeeShift(employeeId);
  }

  @Get('employee/:employeeId/history')
  @ApiOperation({ summary: 'Get employee shift history' })
  async getEmployeeShiftHistory(@Param('employeeId', ParseIntPipe) employeeId: number) {
    return this.shiftsService.getEmployeeShiftHistory(employeeId);
  }
}
