import { ApiProperty } from '@nestjs/swagger';

export class AuthUserEntity {
    @ApiProperty()
    id: string;

    @ApiProperty()
    name?: string | null;

    @ApiProperty()
    email: string;

    @ApiProperty()
    rank: number;
}
