import { ApiProperty } from '@nestjs/swagger';

export class UserEntity {
    @ApiProperty()
    id: string;

    @ApiProperty()
    createdAt: Date;

    @ApiProperty()
    updatedAt: Date;

    @ApiProperty()
    name?: string | null;

    @ApiProperty()
    isEmailMarketingAllowed: boolean | null;

    @ApiProperty()
    email: string;

    @ApiProperty()
    password?: string | null;

    @ApiProperty()
    wheelDiscountValue: number | null;

    @ApiProperty()
    latestSpinDate?: Date | null;
}
