import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';

export const PRODUCT_TYPES = [
  'Raw Material',
  'Semi-Finished Product',
  'Finished Product',
  'Consumable',
  'Spare Part',
  'Service',
] as const;

const DECIMAL = /^\d+(\.\d{1,6})?$/;
const DECIMAL_MESSAGE = 'must be a non-negative decimal with at most 6 decimal places';

export class CreateUnitDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateUnitDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class CreateConversionDto {
  @IsUUID('4')
  fromUnitId!: string;

  @IsUUID('4')
  toUnitId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `factor ${DECIMAL_MESSAGE}` })
  factor!: string;
}

export class CreateCategoryDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class CreateProductDto {
  @IsString()
  @MinLength(1)
  sku!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsIn(PRODUCT_TYPES)
  productType!: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsUUID('4')
  baseUnitId!: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `purchasePrice ${DECIMAL_MESSAGE}` })
  purchasePrice?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `salesPrice ${DECIMAL_MESSAGE}` })
  salesPrice?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(PRODUCT_TYPES)
  productType?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsOptional()
  @IsUUID('4')
  baseUnitId?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `purchasePrice ${DECIMAL_MESSAGE}` })
  purchasePrice?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `salesPrice ${DECIMAL_MESSAGE}` })
  salesPrice?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class UpdateTrackingDto {
  @IsOptional()
  @IsBoolean()
  inventoryTracking?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(1)
  barcode?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `reorderPoint ${DECIMAL_MESSAGE}` })
  reorderPoint?: string;

  @IsOptional()
  @IsUUID('4')
  purchaseUnitId?: string;

  @IsOptional()
  @IsUUID('4')
  salesUnitId?: string;
}
