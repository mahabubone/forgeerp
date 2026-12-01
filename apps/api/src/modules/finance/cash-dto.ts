import { IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';

const DECIMAL = /^-?\d+(\.\d{1,6})?$/;

export class CreateCashBankAccountDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsIn(['Cash', 'Bank']) accountType!: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() @Matches(DECIMAL) openingBalance?: string;
}

export class UpdateCashBankAccountDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsIn(['active', 'inactive']) status?: string;
}