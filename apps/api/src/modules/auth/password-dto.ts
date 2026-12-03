import { IsBoolean, IsEmail, IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString() currentPassword!: string;
  @IsString() @MinLength(12) newPassword!: string;
}

export class ForgotPasswordDto {
  @IsEmail() email!: string;
}

export class ResetPasswordDto {
  @IsString() token!: string;
  @IsString() @MinLength(12) newPassword!: string;
}

export class AdminResetPasswordDto {
  @IsString() @MinLength(12) newPassword!: string;
  @IsBoolean() mustChangePassword!: boolean;
}