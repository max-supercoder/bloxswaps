import { Bot } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

export class BotInfoResponseDto implements Partial<Bot> {
  @Expose()
  id: Bot['id'];

  @Expose()
  name: Bot['name'];

  @Expose()
  image: Bot['image'];

  @Expose()
  linkCode: Bot['linkCode'];
} 