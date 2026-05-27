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
import { CompaniesService } from './companies.service';
import { CreateCompanyDto, UpdateCompanyDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Companies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies')
export class CompaniesController {
  constructor(private companiesService: CompaniesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new company (Super Admin only)' })
  async create(@Body() dto: CreateCompanyDto, @Req() req: any) {
    if (req.user.role !== 'SUPER_ADMIN') {
      throw new Error('Only super admins can create companies');
    }
    return this.companiesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all companies (Super Admin) or own company' })
  async findAll(@Req() req: any) {
    if (req.user.role === 'SUPER_ADMIN') {
      return this.companiesService.findAll();
    }
    // لو مش Super Admin، يشوف شركته بس
    const company = await this.companiesService.findOne(
      req.user.companyId,
      req.user.companyId,
      req.user.role,
    );
    return [company];
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a company by ID' })
  async findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.companiesService.findOne(id, req.user.companyId, req.user.role);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a company' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanyDto,
    @Req() req: any,
  ) {
    return this.companiesService.update(id, dto, req.user.companyId, req.user.role);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a company (Super Admin only)' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.companiesService.remove(id, req.user.role);
  }
}
