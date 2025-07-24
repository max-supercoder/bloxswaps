import axios from 'axios';
import { discordConfig } from '../../config/index.js';


// eslint-disable-next-line turbo/no-undeclared-env-vars
const DISCORD_WEBHOOK_URL = discordConfig.webhookUrl;
/**
 * Send notification to Discord webhook
 * @param message Message to send
 */
export async function sendDiscordNotification(message: string, webhookUrl?: string): Promise<void> {
    const url = webhookUrl || DISCORD_WEBHOOK_URL;
    if (!url) {
        console.log('Discord webhook URL not configured');
        return;
    }

    try {
        await axios.post(url, {
            content: message
        });
    } catch (error) {
        console.error('Failed to send Discord notification:', error instanceof Error ? error.message : 'Unknown error');
    }
}   