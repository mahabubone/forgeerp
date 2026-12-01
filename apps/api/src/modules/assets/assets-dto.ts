import { IsDateString, IsInt, IsOptional, IsString, Matches, Min, MinLength } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class CreateAssetDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() category?: string;
  @IsString() @Matches(DECIMAL) cost!: string;
  @IsDateString() acquisitionDate!: string;
  @IsInt() @Min(1) usefulLifeMonths!: number;
}