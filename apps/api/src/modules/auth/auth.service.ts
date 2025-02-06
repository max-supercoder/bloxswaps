import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PASSPHRASE_LENGTH, PASSPHRASE_WORDS } from 'src/constants/auth.constants';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePassphraseDto } from './dto/create-passphrase.dto';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  async createPassphrase({ username }: CreatePassphraseDto) {
    try {
      const passphrase = this.generatePassphrase();

      await this.prisma.passphrase.create({
        data: {
          username,
          passphrase,
        },
      });

      return {
        passphrase,
      };
    } catch (e) {
      throw new InternalServerErrorException('An error occurred generating your passphrase');
    }
  }

  // Generate a sequence of random words to use for login verification
  private generatePassphrase(
    words: string[] = PASSPHRASE_WORDS,
    count: number = PASSPHRASE_LENGTH
  ) {
    const shuffled = [...words];

    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (shuffled.length - i));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, count).join(' ');
  }
}
