import { IsNumber, IsNotEmpty, IsString, IsOptional, IsEnum, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAdjustmentDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  payrollId: number;

  @ApiProperty({ example: 'BONUS', enum: ['BONUS', 'DEDUCTION', 'TAX', 'INSURANCE', 'LOAN_INSTALLMENT', 'PENALTY', 'COMMISSION', 'ALLOWANCE'] })
  @IsEnum(['BONUS', 'DEDUCTION', 'TAX', 'INSURANCE', 'LOAN_INSTALLMENT', 'PENALTY', 'COMMISSION', 'ALLOWANCE'])
  @IsNotEmpty()
  type: string;

  @ApiProperty({ example: 500.00 })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiPropertyOptional({ example: 'Performance bonus' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}
