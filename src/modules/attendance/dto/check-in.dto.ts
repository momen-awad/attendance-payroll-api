import { IsNumber, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckInDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  employeeId: number;

  @ApiPropertyOptional({ example: 1 })
  @IsNumber()
  @IsOptional()
  shiftId?: number;

  @ApiPropertyOptional({ example: 'MOBILE_GPS' })
  @IsEnum(['BIOMETRIC', 'MANUAL', 'MOBILE_GPS', 'QR_CODE', 'WEB'])
  @IsOptional()
  source?: string;

  @ApiPropertyOptional({ example: 30.0444 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 31.2357 })
  @IsNumber()
  @IsOptional()
  longitude?: number;
}
