import { WebSocket, RawData } from 'ws';
import { BotWebSocket } from '../../types/connection.types.js';

export const sendMessage = (ws: WebSocket | BotWebSocket, type: string, data: Record<string, unknown>) => {
    try {
        if (ws.readyState === WebSocket.OPEN) {
            const message = { 
                type, 
                timestamp: Date.now(),
                ...data
            };
            ws.send(JSON.stringify(message));
            return true;
        } else {
            console.warn('WebSocket not open, message not sent:', { type, data });
            return false;
        }
    } catch (error) {
        console.error('Failed to send message:', error);
        return false;
    }
};  

export const sendResponse = (ws: WebSocket | BotWebSocket, type: string, data: Record<string, unknown>) => {
    sendMessage(ws, type, data);
};

export const sendErrorResponse = (ws: WebSocket | BotWebSocket, errorCode: string, errorMessage: string, details?: Record<string, unknown>) => {
    console.debug(`Sending error response: ${errorCode} - ${errorMessage}`);
    sendMessage(ws, 'error', {
        code: errorCode,
        message: errorMessage,
        timestamp: Date.now(),
        ...(details || {})
    });
};

export const validateMessage = (ws: WebSocket | BotWebSocket, rawData: RawData) => {
    try {
        // Parse the message
        const messageStr = Buffer.from(rawData.toString()).toString('utf-8');
        let message;
        
        try {
            message = JSON.parse(messageStr);
        } catch (parseError) {
            // JSON parse error - send specific error response
            sendErrorResponse(ws, 'INVALID_JSON', 'Message is not valid JSON', { raw: messageStr.substring(0, 100) });
            throw new Error('Invalid JSON format');
        }
        
        
        // Validate message structure
        if (!message || typeof message !== 'object') {
            sendErrorResponse(ws, 'INVALID_FORMAT', 'Message must be a JSON object');
            throw new Error('Invalid message format - not an object');
        }

        // Validate message type
        if (!message.type) {
            sendErrorResponse(ws, 'MISSING_TYPE', 'Message type is required');
            throw new Error('Message type is required');
        }
        
        // Validate message type is a string
        if (typeof message.type !== 'string') {
            sendErrorResponse(ws, 'INVALID_TYPE', 'Message type must be a string');
            throw new Error('Message type must be a string');
        }

        return message;
    } catch (error) {
        console.error('Message validation error:', error);
        throw error;
    }
};

