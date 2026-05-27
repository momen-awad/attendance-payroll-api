import { IsNumber, IsNotEmpty, IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeaveRequestDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  employeeId: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  leaveTypeId: number;

  @ApiProperty({ example: '2024-02-10' })
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ example: '2024-02-12' })
  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @ApiPropertyOptional({ example: 'Family vacation' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}
