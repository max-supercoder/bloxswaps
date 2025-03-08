import { createClient } from 'redis';

/**
 * Redis client configuration
 * Creates a new Redis client with credentials and connection details from environment variables
 */
const redisClient = createClient({
    username: process.env.REDIS_USERNAME,
    password: process.env.REDIS_PASSWORD,
    socket: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT || '11323') // Default port if not specified
    }
});

// Error handling for Redis client
redisClient.on('error', err => console.log('Redis Client Error', err));

// Establish connection
await redisClient.connect();

// Export configured and connected Redis client
export default redisClient;