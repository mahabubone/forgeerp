import { IsDateString, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateEmployeeDto {
  @IsString() @MinLength(1) code!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() department?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() manager?: string;
  @IsOptional() @IsDateString() hireDate?: string;
  @IsOptional() @IsUUID('4') userId?: string;
}

export class UpdateEmployeeDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() department?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() status?: string;
}