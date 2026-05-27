import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { HolidaysService } from './holidays.service';
import { CreateHolidayDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Holidays')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('holidays')
export class HolidaysController {
  constructor(private holidaysService: HolidaysService) {}

  @Post()
  @ApiOperation({ summary: 'Create a holiday' })
  async create(@Body() dto: CreateHolidayDto, @Req() req: any) {
    return this.holidaysService.create(req.user.companyId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all holidays' })
  @ApiQuery({ name: 'year', required: false, example: 2024 })
  async findAll(@Req() req: any, @Query('year') year?: number) {
    return this.holidaysService.findAll(req.user.companyId, year);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a holiday' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.holidaysService.remove(req.user.companyId, id);
  }
}
