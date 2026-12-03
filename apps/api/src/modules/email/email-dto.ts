import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsString, Matches, Min } from 'class-validator';

export class SaveEmailSettingsDto {
  @IsString() host!: string;
  @Type(() => Number) @IsInt() @Min(1) port!: number;
  @IsString() fromAddress!: string;
  @IsBoolean() secure!: boolean;
}

export class TestEmailDto {
  @IsString() @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/) to!: string;
}