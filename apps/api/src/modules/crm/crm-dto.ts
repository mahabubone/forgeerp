import { IsDateString, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateContactDto {
  @IsUUID('4') customerId!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() role?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() phone?: string;
}

export class CreateActivityDto {
  @IsUUID('4') customerId!: string;
  @IsString() @MinLength(1) type!: string;
  @IsDateString() activityDate!: string;
  @IsString() @MinLength(1) summary!: string;
  @IsOptional() @IsDateString() followUpDate?: string;
}