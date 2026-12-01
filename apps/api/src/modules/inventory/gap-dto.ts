import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsDateString, IsOptional, IsString, IsUUID, Matches, MinLength, ValidateNested } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class TransferLineDto {
  @IsUUID('4') productId!: string;
  @IsString() @Matches(DECIMAL) quantity!: string;
  @IsUUID('4') unitId!: string;
}

export class CreateTransferDto {
  @IsUUID('4') sourceWarehouseId!: string;
  @IsUUID('4') destinationWarehouseId!: string;
  @IsDateString() transferDate!: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => TransferLineDto) lines!: TransferLineDto[];
}

export class AdjustmentLineDto {
  @IsUUID('4') productId!: string;
  @IsString() @Matches(DECIMAL) quantity!: string;
}

export class CreateAdjustmentDto {
  @IsUUID('4') warehouseId!: string;
  @IsDateString() adjustmentDate!: string;
  @IsString() @MinLength(1) reason!: string;
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => AdjustmentLineDto) lines!: AdjustmentLineDto[];
}

export class CountLineDto {
  @IsUUID('4') productId!: string;
  @IsString() @Matches(DECIMAL) systemQuantity!: string;
  @IsString() @Matches(DECIMAL) countedQuantity!: string;
}

export class CreateStockCountDto {
  @IsUUID('4') warehouseId!: string;
  @IsDateString() countDate!: string;
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => CountLineDto) lines!: CountLineDto[];
}