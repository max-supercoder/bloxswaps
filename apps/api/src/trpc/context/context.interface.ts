import { User } from '@api/src/entities/user.entity';
import { Request, Response } from 'express';

export interface IAppContext {
  req: Request;
  res: Response;
  user: User;
}
