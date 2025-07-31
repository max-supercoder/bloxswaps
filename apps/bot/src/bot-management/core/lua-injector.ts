import { botConfig, serverConfig } from '../../config/index.js';

export function getBotConfig() {
    const config = {
        socketUrl: `ws://10.0.2.2:${serverConfig.port}/bot`,
        authToken: botConfig.botAuthToken,
    };
    
    // This would be injected into the Lua environment
    return `
    local HttpService = game:GetService("HttpService")
    getgenv().BotConfig = HttpService:JSONDecode('${JSON.stringify(config)}')`;
}
