import { IsNumber, IsNotEmpty, IsDateString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignShiftDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  employeeId: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  shiftId: number;

  @ApiProperty({ example: '2024-01-01' })
  @IsDateString()
  @IsNotEmpty()
  effectiveFrom: string;

  @ApiPropertyOptional({ example: '2024-12-31' })
  @IsDateString()
  @IsOptional()
  effectiveTo?: string;
}
