import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import axios from 'axios';
import * as passport from 'passport';
import Strategy = require('passport-roblox');

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

@Injectable()
export class RobloxStrategy extends PassportStrategy(Strategy, 'roblox') {
  private readonly logger = new Logger(RobloxStrategy.name);

  constructor() {
    super({
      authorizationURL: 'https://authorize.roblox.com/',
      tokenURL: 'https://apis.roblox.com/oauth/v1/token',
      clientID: process.env.ROBLOX_CLIENT_ID,
      clientSecret: process.env.ROBLOX_CLIENT_SECRET,
      callbackURL: process.env.ROBLOX_CALLBACK_URL,
      response_types: ['code'],
      scope: 'openid profile',
      id_token_signed_response_alg: 'ES256',
      state: true,
      pkce: true,
      store: true,
      passReqToCallback: true,
      customHeaders: {
        'User-Agent': 'BloxSwaps/1.0',
      },
      timeout: 10000,
      proxy: false,
      async getOAuthAccessToken(code, params, callback) {
        let retries = 0;
        const attempt = async () => {
          try {
            const response = await axios.post(
              this.tokenURL,
              {
                grant_type: 'authorization_code',
                code,
                redirect_uri: this.callbackURL,
                client_id: this.clientID,
                client_secret: this.clientSecret,
              },
              {
                timeout: 10000,
                headers: { 'User-Agent': 'BloxSwaps/1.0' },
              }
            );
            callback(null, response.data.access_token, response.data.refresh_token, response.data);
          } catch (error) {
            if (error.code === 'ETIMEDOUT' && retries < MAX_RETRIES) {
              retries++;
              await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
              return attempt();
            }
            callback(error);
          }
        };
        await attempt();
      },
    });

    this.logger.debug('Roblox strategy initialized with config:', {
      clientID: process.env.ROBLOX_CLIENT_ID,
      callbackURL: process.env.ROBLOX_CALLBACK_URL,
    });

    // Serialize user into the session
    passport.serializeUser((user: any, done: any) => {
      this.logger.debug('Serializing user:', user);
      done(null, user);
    });

    // Deserialize user from the session
    passport.deserializeUser((user: any, done: any) => {
      this.logger.debug('Deserializing user:', user);
      done(null, user);
    });
  }

  async validate(
    req: any,
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: any
  ): Promise<any> {
    this.logger.debug('Validate called with profile:', profile);
    this.logger.debug('Request session:', req.session);

    if (!profile) {
      this.logger.error('No profile received from Roblox');
      throw new UnauthorizedException('No profile received from Roblox');
    }

    try {
      // getting roblox user data with timeout and retry
      this.logger.debug('Fetching user info from Roblox API');
      const userRes = await axios.get('https://apis.roblox.com/oauth/v1/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': 'BloxSwaps/1.0',
        },
        timeout: 10000, // 10 second timeout
        validateStatus: (status) => status === 200, // Only accept 200
        maxRedirects: 5,
      });

      const userData = userRes.data;
      this.logger.debug('Received user data from Roblox:', userData);

      const user = {
        userId: userData.sub,
        username: userData.preferred_username,
        picture: userData.picture,
        accessToken,
        refreshToken,
      };

      // Store user in session
      if (req.session) {
        req.session.user = user;
        // Save session explicitly to ensure it's stored
        await new Promise<void>((resolve, reject) => {
          req.session.save((err: any) => {
            if (err) {
              this.logger.error('Failed to save session:', err);
              reject(err);
            } else {
              resolve();
            }
          });
        });
      }

      this.logger.debug('Created user object:', user);
      done(null, user);
    } catch (error) {
      this.logger.error('Failed to fetch Roblox user data:', error);
      if (axios.isAxiosError(error) && error.code === 'ETIMEDOUT') {
        throw new UnauthorizedException('Connection to Roblox timed out. Please try again.');
      }
      throw new UnauthorizedException('Failed to fetch Roblox user data');
    }
  }
}
