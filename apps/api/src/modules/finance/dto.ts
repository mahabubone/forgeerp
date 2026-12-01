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

export class CreateAccountDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsIn(['Asset', 'Liability', 'Equity', 'Revenue', 'Expense'])
  accountType!: string;

  @IsOptional()
  @IsUUID('4')
  parentId?: string;

  @IsOptional()
  @IsBoolean()
  cashBank?: boolean;
}

export class CreatePeriodDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}

export class JournalLineDto {
  @IsUUID('4')
  accountId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `debit ${DECIMAL_MESSAGE}` })
  debit!: string;

  @IsString()
  @Matches(DECIMAL, { message: `credit ${DECIMAL_MESSAGE}` })
  credit!: string;

  @IsOptional()
  @IsString()
  memo?: string;
}

export class CreateJournalDto {
  @IsDateString()
  postingDate!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  sourceType?: string;

  @IsOptional()
  @IsUUID('4')
  sourceId?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => JournalLineDto)
  lines!: JournalLineDto[];
}

export class ReverseDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class InvoiceLineDto {
  @IsUUID('4')
  deliveryLineId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `quantity ${DECIMAL_MESSAGE}` })
  quantity!: string;

  @IsString()
  @Matches(DECIMAL, { message: `unitPrice ${DECIMAL_MESSAGE}` })
  unitPrice!: string;
}

export class CreateInvoiceDto {
  @IsUUID('4')
  customerId!: string;

  @IsUUID('4')
  deliveryId!: string;

  @IsDateString()
  invoiceDate!: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineDto)
  lines!: InvoiceLineDto[];
}

export class InvoiceAllocationDto {
  @IsUUID('4')
  invoiceId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `amount ${DECIMAL_MESSAGE}` })
  amount!: string;
}

export class CreateReceiptDto {
  @IsUUID('4')
  customerId!: string;

  @IsDateString()
  receiptDate!: string;

  @IsString()
  @Matches(DECIMAL, { message: `amount ${DECIMAL_MESSAGE}` })
  amount!: string;

  @IsUUID('4')
  cashAccountId!: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceAllocationDto)
  allocations?: InvoiceAllocationDto[];
}

export class BillAllocationDto {
  @IsUUID('4')
  billId!: string;

  @IsString()
  @Matches(DECIMAL, { message: `amount ${DECIMAL_MESSAGE}` })
  amount!: string;
}

export class CreateSupplierPaymentDto {
  @IsUUID('4')
  supplierId!: string;

  @IsDateString()
  paymentDate!: string;

  @IsString()
  @Matches(DECIMAL, { message: `amount ${DECIMAL_MESSAGE}` })
  amount!: string;

  @IsUUID('4')
  cashAccountId!: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BillAllocationDto)
  allocations?: BillAllocationDto[];
}
