import { IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class CreatePaymentTermDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() description?: string;
}

export class UpdatePaymentTermDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(['active', 'inactive']) status?: string;
}

export class CreateTaxRateDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsString() @Matches(DECIMAL) rate!: string;
}

export class UpdateTaxRateDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() @Matches(DECIMAL) rate?: string;
  @IsOptional() @IsIn(['active', 'inactive']) status?: string;
}

export class UpdateDocumentNumberingDto {
  @IsOptional() @IsString() @MinLength(1) prefix?: string;
  @IsOptional() @IsIn(['never', 'yearly', 'monthly']) resetPolicy?: string;
}