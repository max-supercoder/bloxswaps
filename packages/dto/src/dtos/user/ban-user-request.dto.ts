import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class BanUserRequestDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reason?: string;
}
