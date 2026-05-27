import { IsNumber, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckOutDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  employeeId: number;

  @ApiPropertyOptional({ example: 30.0444 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 31.2357 })
  @IsNumber()
  @IsOptional()
  longitude?: number;
}
