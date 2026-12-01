import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;
const DECIMAL_MESSAGE = 'must be a non-negative decimal with at most 6 decimal places';

export class BomComponentDto {
  @IsUUID('4')
  componentProductId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsUUID('4')
  unitId!: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `scrapPercent ${DECIMAL_MESSAGE}` })
  scrapPercent?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateBomDto {
  @IsUUID('4')
  productId!: string;

  @IsOptional()
  @IsDateString()
  effectiveDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BomComponentDto)
  components!: BomComponentDto[];
}

export class UpdateBomDto {
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BomComponentDto)
  components?: BomComponentDto[];
}

export class CreateWorkOrderDto {
  @IsUUID('4')
  productId!: string;

  @IsUUID('4')
  bomId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `plannedQuantity ${DECIMAL_MESSAGE}` })
  plannedQuantity!: string;

  @IsUUID('4')
  sourceWarehouseId!: string;

  @IsUUID('4')
  outputWarehouseId!: string;

  @IsOptional()
  @IsDateString()
  plannedStartDate?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReleaseWorkOrderDto {
  @IsOptional()
  @IsBoolean()
  acknowledgeShortages?: boolean;
}

export class CancelWorkOrderDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class MaterialIssueLineDto {
  @IsUUID('4')
  requirementId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;
}

export class CreateMaterialIssueDto {
  @IsUUID('4')
  warehouseId!: string;

  @IsDateString()
  issueDate!: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => MaterialIssueLineDto)
  lines!: MaterialIssueLineDto[];
}

export class ConsumptionDto {
  @IsUUID('4')
  requirementId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `consumedQuantity ${DECIMAL_MESSAGE}` })
  consumedQuantity!: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `scrapQuantity ${DECIMAL_MESSAGE}` })
  scrapQuantity?: string;

  @IsOptional()
  @IsString()
  scrapReason?: string;
}

export class CreateOutputDto {
  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsDateString()
  outputDate!: string;

  @IsOptional()
  @IsString()
  reference?: string;
}
