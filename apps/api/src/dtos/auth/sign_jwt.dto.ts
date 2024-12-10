import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class SignJwtDTO {
    @IsNotEmpty()
    @IsString()
    robloxId: string;

    @IsOptional()
    @IsString()
    robloxUsername?: string;

    @IsOptional()
    @IsString()
    rank: string;
}
