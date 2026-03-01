import { Expose } from 'class-transformer';
import { Bot } from '@bloxswaps/database';

export class BotResponseDto {
  @Expose()
  id: Bot['id'];

  @Expose()
  name: Bot['name'];

  @Expose()
  image: Bot['image'];
}
