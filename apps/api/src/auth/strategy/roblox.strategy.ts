import { PassportStrategy } from '@nestjs/passport';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import Strategy = require('passport-roblox');
import axios from 'axios';

@Injectable()
export class RobloxStrategy extends PassportStrategy(Strategy, 'roblox') {
    constructor(

    ) {
        super({
            authorizationURL: 'https://authorize.roblox.com/',
            clientID: process.env.ROBLOX_CLIENT_ID,
            clientSecret: process.env.ROBLOX_CLIENT_SECRET,
            callbackURL: process.env.ROBLOX_RETURN_URI,
            response_types: ['code'],
            scope: 'openid profile',
            id_token_signed_response_alg: 'ES256',
            state: true,
            pkce: true
        });
    }

    async validate(accessToken: string, refreshToken: string, profile: any, done: any): Promise<any> {
        if (!profile) {
            throw new UnauthorizedException();
        }

        let userRes;

        try {
            // getting roblox user data
            userRes = await axios.get('https://apis.roblox.com/oauth/v1/userinfo', {
                headers: {
                    Authorization: `Bearer ${accessToken}`
                }
            });
        } catch (e) {
            throw new UnauthorizedException();
        }

        const userData = userRes.data;

        const user = {
            userId: userData.sub,
            username: userData.preferred_username,
            picture: userData.picture,
            accessToken,
            refreshToken
        };

        done(null, user);
    }
}
