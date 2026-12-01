import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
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

export class QuotationLineDto {
  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsUUID('4')
  unitId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `unitPrice ${DECIMAL_MESSAGE}` })
  unitPrice!: string;
}

export class CreateQuotationDto {
  @IsUUID('4')
  customerId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsDateString()
  quotationDate!: string;

  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => QuotationLineDto)
  lines!: QuotationLineDto[];
}

export class RejectDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class SalesOrderLineDto {
  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsUUID('4')
  unitId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `unitPrice ${DECIMAL_MESSAGE}` })
  unitPrice!: string;
}

export class CreateSalesOrderDto {
  @IsUUID('4')
  customerId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsOptional()
  @IsUUID('4')
  quotationId?: string;

  @IsDateString()
  orderDate!: string;

  @IsOptional()
  @IsDateString()
  requestedDate?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  deliveryAddress?: AddressDto;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => SalesOrderLineDto)
  lines!: SalesOrderLineDto[];
}

export class CancelSalesOrderDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class DeliveryLineDto {
  @IsUUID('4')
  salesOrderLineId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;
}

export class CreateDeliveryDto {
  @IsUUID('4')
  salesOrderId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsDateString()
  deliveryDate!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => DeliveryLineDto)
  lines!: DeliveryLineDto[];
}