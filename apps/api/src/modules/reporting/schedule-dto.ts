import { IsArray, IsEmail, IsIn, IsString } from 'class-validator';

export class CreateSubscriptionDto {
  @IsString() report!: string;
  @IsIn(['daily', 'weekly', 'monthly']) frequency!: string;
  @IsArray() @IsEmail({}, { each: true }) recipients!: string[];
}