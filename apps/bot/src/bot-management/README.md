# Bot Management System

This module handles the management of Roblox bots, including reconnection when they disconnect.

## Overview

The bot management system consists of several components:

1. **BotManager**: The implementation class that orchestrates bot reconnections
2. **index.ts**: The public API that exports functions to interact with the bot manager
3. **BotDatabaseService**: Handles database operations related to bots
4. **AdbService**: Handles ADB commands for reconnecting bots

## File Structure

```
src/
├── bot-management/
│   ├── index.ts             (exports public API)
│   ├── bot-manager.ts        (implementation)
│   ├── db-service.ts        (database operations)
│   ├── adb-service.ts       (ADB operations)
│   └── README.md            (documentation)
```

## How It Works

When a bot disconnects, the following process occurs:

1. The WebSocket manager detects the disconnection and calls `handleBotDisconnection(botId)`
2. The bot manager retrieves the bot details from the database (port, placeId, lobbyLink)
3. The bot manager uses ADB to reconnect to the device and launch Roblox with the appropriate parameters
4. The bot manager also performs periodic checks to ensure all bots are connected

## Environment Variables

The system requires the following environment variables:

- `ADB_PATH`: The path to the ADB executable

## Database Schema

The system uses the following database schema:

```prisma
model Bot {
  id          String      @id
  name        String      @unique
  game        String
  inventories BotInventory[]
  createdAt   DateTime    @default(now())
  placeId     String?
  lobbyLink   String?
  port        Int
}
```

## Usage

The bot manager is automatically initialized when the server starts. It will handle bot disconnections and perform periodic checks to ensure all bots are connected.

### Importing the Module

```typescript
// Import specific functions
import { handleBotDisconnection, initBotManager } from '../bot-management/index.js';

// Or import everything
import * as BotManagement from '../bot-management/index.js';
```

### Reconnection Process

When a bot disconnects, the system will:

1. Retrieve the bot details from the database
2. Connect to the device using ADB
3. Launch Roblox with the appropriate parameters:
   ```
   roblox://experiences/start?fullLink=${placeId}\&linkCode=${linkCode}
   ```
4. Track reconnection attempts and use exponential backoff for retries 