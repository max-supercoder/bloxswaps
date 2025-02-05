import { IsNotEmpty, IsString } from 'class-validator';

export class CreatePassphraseDto {
  @IsString()
  @IsNotEmpty()
  username: string;
}
