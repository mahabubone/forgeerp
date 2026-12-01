import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;
const DECIMAL_MESSAGE = 'must be a non-negative decimal with at most 6 decimal places';

export class RequisitionLineDto {
  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsUUID('4')
  unitId!: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateRequisitionDto {
  @IsUUID('4')
  warehouseId!: string;

  @IsOptional()
  @IsDateString()
  neededDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => RequisitionLineDto)
  lines!: RequisitionLineDto[];
}

export class ConvertRequisitionDto {
  @IsUUID('4')
  supplierId!: string;

  @IsDateString()
  orderDate!: string;

  @IsOptional()
  @IsDateString()
  expectedDate?: string;
}

export class PurchaseOrderLineDto {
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

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreatePurchaseOrderDto {
  @IsUUID('4')
  supplierId!: string;

  @IsUUID('4')
  warehouseId!: string;

  @IsOptional()
  @IsUUID('4')
  requisitionId?: string;

  @IsDateString()
  orderDate!: string;

  @IsOptional()
  @IsDateString()
  expectedDate?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderLineDto)
  lines!: PurchaseOrderLineDto[];
}

export class RejectDocumentDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class ReceiptLineDto {
  @IsOptional()
  @IsUUID('4')
  purchaseOrderLineId?: string;

  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `receivedQuantity ${DECIMAL_MESSAGE}` })
  receivedQuantity!: string;

  @IsString()
  @Matches(DECIMAL, { message: `acceptedQuantity ${DECIMAL_MESSAGE}` })
  acceptedQuantity!: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `rejectedQuantity ${DECIMAL_MESSAGE}` })
  rejectedQuantity?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL, { message: `unitCost ${DECIMAL_MESSAGE}` })
  unitCost?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateGoodsReceiptDto {
  @IsUUID('4')
  warehouseId!: string;

  @IsDateString()
  receiptDate!: string;

  @IsString()
  @MinLength(1)
  sourceType!: string;

  @IsOptional()
  @IsUUID('4')
  purchaseOrderId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ReceiptLineDto)
  lines!: ReceiptLineDto[];
}

export class IssueLineDto {
  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateGoodsIssueDto {
  @IsUUID('4')
  warehouseId!: string;

  @IsDateString()
  issueDate!: string;

  @IsIn(['production', 'customer'])
  purpose!: string;

  @IsString()
  @MinLength(1)
  sourceType!: string;

  @IsOptional()
  @IsString()
  sourceReference?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => IssueLineDto)
  lines!: IssueLineDto[];
}

export class BillLineDto {
  @IsUUID('4')
  productId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsString()
  @Matches(DECIMAL, { message: `unitPrice ${DECIMAL_MESSAGE}` })
  unitPrice!: string;

  @IsOptional()
  @IsUUID('4')
  receiptLineId?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateSupplierBillDto {
  @IsUUID('4')
  supplierId!: string;

  @IsOptional()
  @IsUUID('4')
  purchaseOrderId?: string;

  @IsDateString()
  billDate!: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BillLineDto)
  lines!: BillLineDto[];
}

export class PostSupplierBillDto {
  @IsOptional()
  @IsBoolean()
  acknowledgeVariance?: boolean;
}
