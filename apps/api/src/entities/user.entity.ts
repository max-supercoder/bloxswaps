import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';

export class User {
    @ApiProperty()
    @IsNotEmpty()
    robloxId: string;

    @ApiProperty()
    @IsNotEmpty()
    robloxUsername: string;

    @ApiProperty()
    @IsNotEmpty()
    rank: string;
}
