import { IsString, Matches } from 'class-validator';

export class VerifyMfaDto {
  @IsString() @Matches(/^[0-9]{6}$/) code!: string;
}