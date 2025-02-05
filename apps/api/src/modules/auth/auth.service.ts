import { Injectable } from '@nestjs/common';
import { PASSPHRASE_LENGTH, PASSPHRASE_WORDS } from 'src/constants/auth.constants';

@Injectable()
export class AuthService {
  createPassphrase() {
    const passphrase = this.generatePassphrase();

    return {
      passphrase,
    };
  }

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
