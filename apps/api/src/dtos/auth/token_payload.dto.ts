import { IsNotEmpty, IsString } from 'class-validator';

export class TokenPayloadDTO {
    @IsNotEmpty()
    @IsString()
    token: string;

    user: any;
}
