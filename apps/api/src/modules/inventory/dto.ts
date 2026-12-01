import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AddressDto } from '../partners/dto';

const DECIMAL = /^\d+(\.\d{1,6})?$/;
const DECIMAL_MESSAGE = 'must be a non-negative decimal with at most 6 decimal places';

export class CreateWarehouseDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateWarehouseDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class CreateLocationDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;
}

export class UpdateLocationDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class OpeningBalanceDto {
  @IsUUID('4')
  productId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `unitCost ${DECIMAL_MESSAGE}` })
  unitCost?: string;

  @IsDateString()
  movementDate!: string;

  @IsOptional()
  @IsString()
  reference?: string;
}

export class CreateReservationDto {
  @IsUUID('4')
  productId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsString()
  @MinLength(1)
  sourceType!: string;

  @IsOptional()
  @IsString()
  sourceReference?: string;

  @IsOptional()
  @IsString()
  requestId?: string;
}

export class ReleaseReservationDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}
