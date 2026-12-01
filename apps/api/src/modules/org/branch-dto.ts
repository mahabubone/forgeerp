import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateBranchDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() legalEntityReference?: string;
}

export class UpdateBranchDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() legalEntityReference?: string;
  @IsOptional() @IsString() status?: string;
}