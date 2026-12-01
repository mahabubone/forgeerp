import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateGroupDto {
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() groupCurrency?: string;
}

export class AddGroupMemberDto {
  @IsUUID('4') organizationId!: string;
}