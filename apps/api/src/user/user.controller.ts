import {
  Controller,
  Get,
  UseGuards,
  Request,
  Response,
  Injectable,
  Post,
  Body,
} from '@nestjs/common';
import { AuthGuard as LocalAuthGuard } from '@api/src/auth/guard/auth.guard';
import { UserService } from '@api/src/user/user.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @ApiTags('User')
  @ApiOperation({ summary: 'Get user balance' })
  @ApiResponse({ status: 200, description: 'OK' })
  @UseGuards(LocalAuthGuard)
  @Get('/balance')
  async getBalance(@Request() req: any) {
    return await this.userService.handleGetBalance(req.user);
  }

  @ApiTags('User')
  @ApiOperation({ summary: 'Create or update user balance' })
  @ApiResponse({ status: 200, description: 'OK' })
  @UseGuards(LocalAuthGuard)
  @Post('/balance')
  async createOrUpdateBalance(@Body() body: { balance: number }, @Request() req: any) {
    return await this.userService.handleCreateOrUpdateBalance(body.balance, req.user);
  }
}
