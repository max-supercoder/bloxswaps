# BloxSwaps Bot Setup Guide

This guide will walk you through the process of setting up and configuring the BloxSwaps bot for Roblox automation.

## Prerequisites

- MuMu Player (Android emulator)
- Delta client
- Roblox account for the bot
- Valid Delta key
- ADB (Android Debug Bridge)

## Installation Steps

### 1. Install MuMu Player

1. Download MuMu Player from the official website: [MuMu Player](https://www.mumuplayer.com/)
2. Install and run MuMu Player
3. Complete the initial setup process

### 2. Download and Setup Delta

1. Download Delta client from: [Delta Executor Mobile](https://deltaexploits.gg/delta-executor-mobile)
2. Install Delta on your MuMu Player
3. Open Delta after installation
4. **IMPORTANT**: You MUST redeem your Delta key before proceeding to the next steps

### 3. Install ADB (Android Debug Bridge)

1. Download ADB from: [ADB Platform Tools](https://developer.android.com/tools/releases/platform-tools)
2. Extract the downloaded file to a location on your computer
3. Make note of the installation path as you'll need it for the environment configuration

### 4. Configure Bot in Database

You need to insert the following information into the bot model database:

#### Bot Account Information
- **ID**: Your bot's Roblox user ID
- **Name**: Your bot's Roblox username or display name

#### Game Information
- **PlaceID**: The specific Roblox game ID
  1. Using a browser, go to the desired game
  2. Click on the game to view its page
  3. The PlaceID can be found in the URL (e.g., `https://www.roblox.com/games/PLACEID/...`)

![Finding PlaceID Example](./assests/placeid-example.png)

#### Private Server Configuration
- **LinkCode**: The private server link code
  1. Using the bot account that created the private server (MANDATORY - MUST BE THE LOBBY OWNER)
  2. Go to the game you want to use
  3. Choose "Servers" tab
  4. Find your private server and click the three dots (⋮)
  5. Select "Copy Config URL"
  6. Paste the URL in your browser

![Finding LinkCode Example 1](./assests/linkcode-example1.png)
![Finding LinkCode Example 2](./assests/linkcode-example2.png)
![Finding LinkCode Example 3](./assests/linkcode-example3.png)

#### Emulator Configuration
- **adbPort**: The emulator port the bot is running on
  1. Open Delta
  2. Click the down arrow
  3. Choose "Multi instances"
  4. Click on "ADB" at the top to view port information
  
![Finding ADB Port Example 1](./assests/adbport-example1.png)
![Finding ADB Port Example 2](./assests/adbport-example2.png)

#### Cookie Configuration
- **Cookie**: Used for friend requests
  1. Using the bot account (MUST BE THE LOBBY OWNER), press SHIFT+F9
  2. Copy the full cookie (including the warning)

![Cookie Example](./assests/cookie-example.png)

### 5. Environment Configuration

1. Copy the `.env.example` file to a new file named `.env`
2. Fill in the required environment variables:
   - SERVER_PORT: Port for the bot server
   - BOT_AUTH_KEY: Authentication key for the bot websocket
   - SITE_AUTH_KEY: Authentication key for the site socket io
   - ADB_PATH: Path to ADB executable (from step 3)
   - DISCORD_WEBHOOK_URL: Discord webhook for notifications (optional)




## 6. Database Configuration

After completing all the above steps, you'll need to add your bot to the database. Use the following SQL statements, replacing the placeholder values with your actual configuration:

For the bot table:
```sql
INSERT INTO bot (id, name, adb_port, place_id, link_code, lobby_owner)
VALUES
('botid', 'botname', port_number, 'placeid', 'linkcode', boolean)
```

Where:
- `botid`: [Bot ID](#bot-account-information)
- `botname`: [Bot Name](#bot-account-information)
- `port_number`: [ADB Port](#emulator-configuration)
- `placeid`: [Place ID](#game-information)
- `linkcode`: [Link Code](#private-server-configuration)
- `boolean`: true/false depending on if this bot is the [lobby owner](#private-server-configuration)

For the bot_cookie table:
```sql
INSERT INTO bot_cookie (id, cookie, bot_id)
VALUES
('random-uuid', 'cookie', 'botid')
```

Where:
- `random-uuid`: A randomly generated UUID
- `cookie`: [Cookie](#cookie-configuration)
- `botid`: [Bot ID](#bot-account-information) (same as above)

Click on any of the linked values above to navigate to the section explaining how to obtain that information.

### 7. Starting the Bot

1. Install dependencies (from repo root):
   ```
   pnpm install
   ```

2. Build the project:
   ```
   pnpm build:bot
   ```

3. Start the bot in dev mode:
   ```
   pnpm dev:bot
   ```

   Or for production:
   ```
   pnpm start:bot
   ```

## Troubleshooting

- Ensure Delta key is redeemed before attempting to connect the bot
- Verify the bot account has proper permissions for the game
- Check that the ADB connection is properly configured
- Make sure the private server link is generated from the bot account



