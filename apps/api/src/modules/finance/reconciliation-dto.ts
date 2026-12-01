import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

const DECIMAL = /^-?\d+(\.\d{1,6})?$/;

export class CreateReconciliationDto {
  @IsString() cashBankAccountId!: string;
  @IsOptional() @IsString() openingBalance?: string;
  @IsString() @Matches(DECIMAL) statementBalance!: string;
}

export class AddReconciliationLineDto {
  @IsString() lineDate!: string;
  @IsString() @MinLength(1) description!: string;
  @IsString() @Matches(DECIMAL) amount!: string;
}

export class MatchReconciliationLineDto {
  @IsString() journalId!: string;
}

export class ImportStatementDto {
  @IsString() @MinLength(1) text!: string;
}