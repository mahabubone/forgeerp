import { IsArray, IsEmail, IsString, IsUUID, MinLength } from 'class-validator';

export class InviteNewMemberDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(2) fullName!: string;
  @IsArray() @IsUUID('4', { each: true }) roleIds!: string[];
}

export class UpdateProfileDto {
  @IsString() @MinLength(2) fullName!: string;
  @IsEmail() email!: string;
}

export class UpdateUserStatusDto {
  @IsString() status!: string;
}