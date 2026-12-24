import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const DECIMAL = /^\d+(\.\d{1,6})?$/;

export class CreatePaymentRequestDto {
  @IsString()
  invoiceId!: string;

  @IsString()
  @Matches(DECIMAL)
  amount!: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @IsOptional()
  @IsIn(['success', 'pending', 'failure', 'timeout', 'hosted'])
  scenario?: 'success' | 'pending' | 'failure' | 'timeout' | 'hosted';

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  idempotencyKey?: string;
}

export class CallbackDto {
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  eventId!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(128)
  providerReference!: string;

  @IsIn(['payment.succeeded', 'payment.failed'])
  eventType!: 'payment.succeeded' | 'payment.failed';

  @IsString()
  @Matches(DECIMAL)
  amount!: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @IsString()
  @MinLength(32)
  @MaxLength(128)
  signature!: string;
}
