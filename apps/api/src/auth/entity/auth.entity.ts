import { ApiProperty } from '@nestjs/swagger';
import { AuthUserEntity } from './auth_user.entity';

export class AuthEntity {
    @ApiProperty()
    accessToken: string;

    @ApiProperty()
    refreshToken: string;

    @ApiProperty()
    user: AuthUserEntity;
}
