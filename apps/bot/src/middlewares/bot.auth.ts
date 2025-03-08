import { Request, Response, NextFunction } from 'express';
  
/**
 * Middleware to authenticate bot requests
 * @param req Express Request object containing bot_auth_key header
 * @param res Express Response object
 * @param next NextFunction to pass control to next middleware
 * @returns Response with 403 if unauthorized, otherwise continues to next middleware
 */
export const botAuth = (req: Request, res: Response, next: NextFunction): void | Response => {
  // Extract API key from request header
  const apiKey = req.header("BOT_AUTH_TOKEN");
  const validApiKey = process.env.BOT_AUTH_TOKEN;

  // Validate API key
  if (!apiKey || apiKey !== validApiKey) {
    return res.status(403).json({
      success: false,
      message: "INVALID_AUTH_TOKEN",
    });
  }

  // Continue to next middleware if authenticated
  next();
};