import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class InvalidatePayloadDTO {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    jti: string;
}
