import { IsDateString, IsString, Matches, MinLength } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class CreateExchangeRateDto {
  @IsString() @MinLength(3) fromCurrency!: string;
  @IsString() @MinLength(3) toCurrency!: string;
  @IsString() @Matches(DECIMAL) rate!: string;
  @IsDateString() effectiveDate!: string;
}