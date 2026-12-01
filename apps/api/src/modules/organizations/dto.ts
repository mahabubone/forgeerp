import { IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateOrganizationDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  businessIdentifier!: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/, { message: 'baseCurrency must be a 3-letter uppercase code' })
  baseCurrency!: string;

  @IsString()
  @MinLength(2)
  timezone!: string;
}

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/, { message: 'baseCurrency must be a 3-letter uppercase code' })
  baseCurrency?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  timezone?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}
