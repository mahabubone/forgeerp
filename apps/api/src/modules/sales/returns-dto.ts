import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsDateString, IsOptional, IsString, IsUUID, Matches, MinLength, ValidateNested } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class CustomerReturnLineDto {
  @IsUUID('4') productId!: string;
  @IsString() @Matches(DECIMAL) quantity!: string;
  @IsString() @Matches(DECIMAL) unitPrice!: string;
}

export class CreateCustomerReturnDto {
  @IsUUID('4') customerId!: string;
  @IsUUID('4') warehouseId!: string;
  @IsOptional() @IsUUID('4') deliveryId?: string;
  @IsOptional() @IsUUID('4') invoiceId?: string;
  @IsDateString() returnDate!: string;
  @IsString() @MinLength(1) reason!: string;
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => CustomerReturnLineDto) lines!: CustomerReturnLineDto[];
}

export class SupplierReturnLineDto {
  @IsUUID('4') productId!: string;
  @IsString() @Matches(DECIMAL) quantity!: string;
}

export class CreateSupplierReturnDto {
  @IsUUID('4') supplierId!: string;
  @IsUUID('4') warehouseId!: string;
  @IsOptional() @IsUUID('4') receiptId?: string;
  @IsDateString() returnDate!: string;
  @IsString() @MinLength(1) reason!: string;
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => SupplierReturnLineDto) lines!: SupplierReturnLineDto[];
}