import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class GenerateFilingDto {
  @IsIn(['vat', 'tds']) type!: 'vat' | 'tds';
  @IsString() @Matches(/^\d{4}-\d{2}$/) period!: string;
}
export class ReviewFilingDto {
  @IsIn(['REVIEWED', 'DRAFT']) decision!: 'REVIEWED' | 'DRAFT';
  @IsOptional() @IsString() note?: string;
}
