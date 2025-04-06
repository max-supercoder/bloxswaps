import { Controller, Post, Session } from '@nestjs/common';
import { AuthenticatedSession } from 'src/common/types/session.types';
import { UserInventoryService } from './user-inventory.service';

@Controller('inventory')
export class UserInventoryController {
  constructor(private userInventoryService: UserInventoryService) {}

  @Post()
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    await this.userInventoryService.createInventoryRequest(session.user.id);
  }
}
