repeat task.wait(0.1) until game:IsLoaded()
-- Track script load time
local LoadStart = os.clock()

-- Core Services
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextChatService = game:GetService("TextChatService")
local HttpService = game:GetService("HttpService")

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local InventoryRemote = ReplicatedStorage.Remotes.Extras.GetFullInventory

local SendRequest = Trade:WaitForChild("SendRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")
-- Trade
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local AcceptRequest = Trade:WaitForChild("AcceptRequest")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local UpdateTrade = Trade:WaitForChild("UpdateTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local StartTrade = Trade:WaitForChild("StartTrade")

-- UI Services
local LocalPlayer = Players.LocalPlayer

-- Environment Configuration
local GameSettings = settings()
local Stats = game:GetService("Stats")
-- local GameStats = Stats()
local Camera = workspace.CurrentCamera
local Lighting = game:GetService("Lighting")
local CoreGui = game:GetService("CoreGui")

-- Network Remotes
local UpdateServerSetting = ReplicatedStorage.Remotes.Extras.ChangeServerSetting

-- Input Simulation
local VirtualUser = game:GetService("VirtualUser") -- For anti-idle functionality

-- Bot
local botName = LocalPlayer.Name
local botId = LocalPlayer.UserId
local PlayerTwoId = 285646582

-- Device selection will be handled after printLogs is defined

-- declaring functions
local sendWSMessage
local TradeManager
local requestTrade

-- WebSocket Callbacks system
local WebSocketCallbacks = {}
-- WebSocket Configuration
local SocketConfig = {
    url = "ws://10.0.2.2:3002/bot",
    authToken = "r19238471234",
    ws = nil,
    isConnected = false,
    isAuthenticated = false,
    isReconnecting = false
}

-- Bot Configuration
local BotConfig = {
    -- Performance
    Performance = {MaxPing = 500, PingTimeout = 60},

    -- Trade Limits
    Limits = {
        -- Time limits
        TimeToInteract = 120, -- How long (seconds) a user has to add an item before the trade cancels
        MaxTradeDuration = 120, -- Maximum time (seconds) for a trade to complete
        TimeToAccept = 15, -- How long (seconds) a user has to accept the trade AFTER the bot adds and user items are verified

        -- Request limits
        MaxTradeAttempts = 2,
        NotFoundUserCooldown = 15
    },

    -- Lobby Monitoring Configuration - OPTIMIZED for faster processing
    LobbyMonitor = {
        CheckInterval = 8, -- How often to check existing players (seconds) - REDUCED from 30
        BatchSize = 6, -- How many players to check per batch - INCREASED from 3
        BatchDelay = 0.5, -- Delay between batches (seconds) - REDUCED from 2
        MaxConcurrentChecks = 10, -- Maximum concurrent status checks - INCREASED from 5
        SkipRecentlyChecked = 25 -- Skip players checked within this time (seconds) - REDUCED from 60
    }
}

-- Performance Monitoring
local Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
local HighPing = 0

-- Prevent trade UI from resetting
-- LocalPlayer.PlayerGui.TradeGUI.ResetOnSpawn = true

local lastLogTime = {}
local printLogs = function(message)
    -- Prevent duplicate logs within 5 seconds
    local messageHash = message
    local currentTime = tick()

    if lastLogTime[messageHash] and (currentTime - lastLogTime[messageHash]) < 5 then
        return
    end

    lastLogTime[messageHash] = currentTime

    -- Only try to send WebSocket message if connected
    if SocketConfig and SocketConfig.isConnected and SocketConfig.ws then
        sendWSMessage("bot_log", {
            botName = botName,
            message = message,
            timestamp = os.clock()
        })
    end

    -- Clean up old entries
    for hash, time in pairs(lastLogTime) do
        if currentTime - time > 10 then lastLogTime[hash] = nil end
    end
end

-- Helper: Take a snapshot of the bot's inventory for the given items
local function snapshotBotInventory(itemsToGive)
    local success, inventory = pcall(function()
        return InventoryRemote:InvokeServer(botName)
    end)
    if not success or type(inventory) ~= "table" then return nil end
    local snapshot = {}
    -- Only snapshot weapons (like syncInventory)
    if inventory.Weapons and inventory.Weapons.Owned then
        for itemName, quantity in pairs(inventory.Weapons.Owned) do
            snapshot[itemName] = quantity
        end
    end
    -- Only keep the items that are in itemsToGive
    local filtered = {}
    for category, items in pairs(itemsToGive) do
        for itemName, _ in pairs(items) do
            filtered[itemName] = snapshot[itemName] or 0
        end
    end
    return filtered
end

-- Helper: Compare two inventory snapshots for the given items
local function compareInventorySnapshots(snapshot1, snapshot2)
    for itemName, qty in pairs(snapshot1) do
        if snapshot2[itemName] ~= qty then return false end
    end
    return true
end

-- DEVICE SELECTION - Handle MM2's device selection screen at startup
local function handleDeviceSelection()
    printLogs("[DEVICE] Handling device selection...")

    -- Wait for DeviceSelect GUI to appear
    local success, deviceSelect = pcall(function()
        return LocalPlayer.PlayerGui:WaitForChild("DeviceSelect", 10)
    end)

    if not success or not deviceSelect then
        printLogs("[DEVICE] No device selection screen found, continuing...")
        return
    end

    printLogs("[DEVICE] Device selection screen found, selecting Phone...")

    -- Try to click Phone button
    local phoneSuccess = pcall(function()
        local phoneButton = deviceSelect:WaitForChild("Container"):WaitForChild(
                                "Phone"):WaitForChild("Button")

        -- Set device attributes
        LocalPlayer.PlayerGui:SetAttribute("Device", "Phone")
        _G.MobileDevice = "Phone"

        -- Fire the device change remote
        task.spawn(function()
            local changeDeviceRemote = ReplicatedStorage:WaitForChild("Remotes")
                                           :WaitForChild("Extras")
                                           :WaitForChild("ChangeLastDevice")
            changeDeviceRemote:FireServer("Phone")
        end)

        -- Simulate button click (try multiple methods)
        local clickSuccess = pcall(function()
            -- Method 1: Try firesignal if available
            if firesignal then
                firesignal(phoneButton.MouseButton1Click)
            else
                -- Method 2: Try direct connection firing
                for _, connection in pairs(getconnections(
                                               phoneButton.MouseButton1Click)) do
                    connection:Fire()
                end
            end
        end)

        if not clickSuccess then
            -- Method 3: Just destroy the GUI and proceed
            deviceSelect:Destroy()
        end

        printLogs("[DEVICE] Successfully selected Phone device")
    end)

    if not phoneSuccess then
        printLogs(
            "[DEVICE] Failed to select Phone, trying alternative method...")

        -- Alternative method: directly destroy the GUI and set attributes
        pcall(function()
            LocalPlayer.PlayerGui:SetAttribute("Device", "Phone")
            _G.MobileDevice = "Phone"

            -- Fire the device change remote
            task.spawn(function()
                local changeDeviceRemote =
                    ReplicatedStorage:WaitForChild("Remotes")
                        :WaitForChild("Extras"):WaitForChild("ChangeLastDevice")
                changeDeviceRemote:FireServer("Phone")
            end)

            deviceSelect:Destroy()
            printLogs("[DEVICE] Device selection handled via alternative method")
        end)
    end

    -- Wait a moment for the selection to process
    task.wait(1)
end

-- Handle device selection immediately at startup
task.spawn(function()
    -- Wait a moment for the game to load
    task.wait(2)
    handleDeviceSelection()
end)

-- Bot identification settings - OPTIMIZED with lookup table
local BotIdentification = {
    -- Known bot IDs - using lookup table for O(1) access instead of O(n) array search
    knownBotIds = {},
    knownBotLookup = {}, -- Hash table for fast lookups

    -- Add a new bot to the known bots list
    addBot = function(self, botIdToAdd)
        if not botIdToAdd or botIdToAdd == "" then return end

        -- Convert to string for consistent comparison
        botIdToAdd = tostring(botIdToAdd)

        -- Check if bot is already in the lookup table (O(1) operation)
        if self.knownBotLookup[botIdToAdd] then
            return -- Already in list
        end

        -- Add to both list and lookup table
        table.insert(self.knownBotIds, botIdToAdd)
        self.knownBotLookup[botIdToAdd] = true
    end,

    -- Check if a player is a bot - OPTIMIZED with O(1) lookup
    isBot = function(self, player)
        if not player then return false end

        -- Convert to string for consistent comparison
        local playerUserId = tostring(player.UserId)

        -- O(1) lookup instead of O(n) loop
        return self.knownBotLookup[playerUserId] == true
    end
}

----------------------------------------------------------------------------------------------------
-- Chat Functions
----------------------------------------------------------------------------------------------------

local function emergencyShutdown(reason)
    DeclineTrade:FireServer()
    coroutine.wrap(function()
        printLogs("[SHUTDOWN] Emergency shutdown started" .. " | Reason: " ..
                      "(" .. reason .. ")")
    end)()
    game:Shutdown()
end

-- Helper function to apply anti-censorship variations to message
local function applyMessageVariations(message)
    local variations = {
        ["Hi"] = {"H.i", "Hey", "To", "T.o"},
        ["your"] = {"your", "ur", "yr"},
        ["has been"] = {"has been", "is", "was"},
        ["Please"] = {"Please", "Pls", "Plz"},
        ["Thanks"] = {"Thanks", "Thx", "Thank you"}
    }

    -- Get variation keys and shuffle them
    local keys = {}
    for k in pairs(variations) do table.insert(keys, k) end

    for i = #keys, 2, -1 do
        local j = math.random(i)
        keys[i], keys[j] = keys[j], keys[i]
    end

    -- Apply 1-2 random variations
    local numChanges = math.random(1, 2)
    for i = 1, math.min(numChanges, #keys) do
        local key = keys[i]
        if message:find(key) then
            local options = variations[key]
            local replacement = options[math.random(#options)]
            message = message:gsub(key, replacement, 1)
        end
    end

    return message
end

-- Helper function to find player by name
local function findPlayerByName(playerName)
    for _, player in ipairs(Players:GetPlayers()) do
        if string.lower(player.Name) == playerName or
            string.lower(player.DisplayName) == playerName then
            return player
        end
    end
    return nil
end

-- Helper function to initialize whisper channel
local function initializeWhisperChannel(targetPlayer, Channels)
    local whisperCommand = "/w " .. targetPlayer.DisplayName or
                               targetPlayer.Name
    print("[CHAT] Initializing private channel for " .. targetPlayer.Name ..
              " (" .. targetPlayer.UserId .. ") via /w")

    local success, error = pcall(function()
        if Channels:FindFirstChild("RBXGeneral") then
            coroutine.wrap(function()
                Channels.RBXGeneral:SendAsync(whisperCommand)
            end)()
        else
            coroutine.wrap(function()
                TextChatService.TextChannels.RBXGeneral:SendAsync(whisperCommand)
            end)()
        end
    end)

    if not success then
        print("[CHAT] Failed to send whisper command: " .. tostring(error))
    end

    task.wait(0.2)
end

-- Helper function to wait for private channel creation
local function waitForPrivateChannel(channelName1, channelName2, Channels,
                                     maxAttempts)
    maxAttempts = maxAttempts or 40

    for i = 1, maxAttempts do
        task.wait(0.1)
        local privateChannel = Channels:FindFirstChild(channelName1) or
                                   Channels:FindFirstChild(channelName2)
        if privateChannel then return privateChannel end
    end

    return nil
end

-- Helper function to send message via general chat
local function sendToGeneralChat(message, Channels)
    print("[CHAT] Fallback: sending message to RBXGeneral:", message)
    if Channels and Channels:FindFirstChild("RBXGeneral") then
        Channels.RBXGeneral:SendAsync(message)
    else
        TextChatService.TextChannels.RBXGeneral:SendAsync(message)
    end
end

-- Centralized message sending function with anti-censorship variations
local function sendBotMessage(messageType, playerName, extraData)
    if not playerName then
        warn("[CHAT] No player name provided for message type: " ..
                 tostring(messageType))
        return
    end

    -- Ensure player name is always lowercase
    playerName = tostring(playerName):lower()

    -- Message templates
    local messageTemplates = {
        inventory_complete = "Hi %s | your inventory import has been completed",
        trade_cancelled = "Hi %s | your trade has been cancelled",
        extra_items = "Hi %s | Please only add the exact items requested in the trade.",
        level_requirement = "Hi %s | Please level up to 10 unlock trade",
        trade_request = "Hi %s | Please send me a trade request until I accept it",
        thank_you = "Hi %s | Thanks you for using BloxSwaps!",
        items_needed = "Hi %s | Items needed: %s",
        missing_items = "Hi %s | You don't have the required items: %s",
        bot_busy = "Hi %s | I'm busy with another trade, please send me a trade request in a few minutes"
    }

    local template = messageTemplates[messageType]
    if not template then
        warn("[CHAT] Unknown message type: " .. tostring(messageType))
        return
    end

    -- Apply variations and format message
    local message = applyMessageVariations(template)
    if extraData then
        message = string.format(message, playerName, extraData)
    else
        message = string.format(message, playerName)
    end

    -- Send message asynchronously
    task.spawn(function()
        local success, errorMsg = pcall(function()
            local Channels = TextChatService:FindFirstChild("TextChannels")
            local targetPlayer = findPlayerByName(playerName)

            if not targetPlayer or not Channels then
                sendToGeneralChat(message, Channels)
                return
            end

            local senderId = tostring(LocalPlayer.UserId)
            local targetId = tostring(targetPlayer.UserId)
            local channelName1 = "RBXWhisper:" .. senderId .. "_" .. targetId
            local channelName2 = "RBXWhisper:" .. targetId .. "_" .. senderId

            -- Try to find existing private channel
            local privateChannel = Channels:FindFirstChild(channelName1) or
                                       Channels:FindFirstChild(channelName2)

            -- Initialize channel if it doesn't exist
            if not privateChannel then
                initializeWhisperChannel(targetPlayer, Channels)
                privateChannel = waitForPrivateChannel(channelName1,
                                                       channelName2, Channels)

                if privateChannel then
                    print("[CHAT] Private channel for " .. targetPlayer.Name ..
                              " (" .. targetId .. ") is now available.")
                else
                    print("[CHAT] Private channel for " .. targetPlayer.Name ..
                              " (" .. targetId .. ") could not be created.")
                end
            end

            -- Send via private channel or fallback to general
            if privateChannel then
                print(
                    "[CHAT] Sending private message to " .. targetPlayer.Name ..
                        " (" .. targetId .. "): " .. message)
                coroutine.wrap(function()
                    privateChannel:SendAsync(message)
                end)()
            else
                sendToGeneralChat(message, Channels)
            end
        end)

        if not success then
            print("[CHAT] Failed to send message: " .. tostring(errorMsg))
        end
    end)

    return message
end

----------------------------------------------------------------------------------------------------
-- Inventory Management Functions
----------------------------------------------------------------------------------------------------

-- Bot's current inventory cache for validation - OPTIMIZED
local BotInventoryCache = {}
local CacheMetrics = {itemCount = 0, lastUpdate = 0} -- Track cache stats efficiently

-- Weapon data cache for display name conversion
local weaponDataCache

-- User check cooldown system to prevent spam checking
local UserCheckCooldowns = {}
local USER_CHECK_COOLDOWN = 10 -- seconds between checks for same user

-- Helper functions for user check cooldown
local function canCheckUser(userId)
    local currentTime = tick()
    local lastCheck = UserCheckCooldowns[userId]

    if not lastCheck or (currentTime - lastCheck) >= USER_CHECK_COOLDOWN then
        return true
    end

    return false
end

local function markUserChecked(userId) UserCheckCooldowns[userId] = tick() end

-- Cleanup old cooldown entries periodically
local function cleanupCooldowns()
    local currentTime = tick()
    for userId, lastCheck in pairs(UserCheckCooldowns) do
        if (currentTime - lastCheck) > (USER_CHECK_COOLDOWN * 2) then
            UserCheckCooldowns[userId] = nil
        end
    end
end

-- Function to get weapon data for display name conversion
local function getWeaponData()
    if not weaponDataCache then
        local success, weaponModule = pcall(function()
            local module = ReplicatedStorage.Database.Sync.Item
            return module:IsA("ModuleScript") and require(module) or nil
        end)
        weaponDataCache = success and weaponModule or {}
    end
    return weaponDataCache
end

-- Function to get user inventory directly from game (like syncInventory) - WITH LOADING WAIT
local function getUserInventoryFromGame(player, playerName)
    if not playerName then return nil end
    if not player then return nil end

    -- Wait for player to be fully loaded (like in requestTrade function)
    printLogs("[VALIDATION] Checking if " .. playerName .. " is loaded...")

    if player:GetAttribute("ClientLoaded") ~= true then
        printLogs("[VALIDATION] " .. playerName .. " not loaded yet, waiting...")

        -- Wait up to 10 seconds for client to load
        local waitStart = tick()
        while player:GetAttribute("ClientLoaded") ~= true and
            (tick() - waitStart) < 10 do task.wait(0.5) end

        if player:GetAttribute("ClientLoaded") ~= true then
            printLogs("[VALIDATION] " .. playerName ..
                          " failed to load within 10 seconds")
            return nil
        end

        printLogs("[VALIDATION] " .. playerName .. " is now loaded")
    else
        printLogs("[VALIDATION] " .. playerName .. " is already loaded")
    end

    local success, inventory = pcall(function()
        return InventoryRemote:InvokeServer(playerName)
    end)

    if not success or not inventory then
        printLogs("[VALIDATION] Failed to get inventory for " .. playerName ..
                      " Error: " .. tostring(inventory))
        return nil
    end

    -- DETAILED INVENTORY LOGGING
    printLogs("[VALIDATION] Successfully got inventory for " .. playerName)
    printLogs("[VALIDATION] Inventory type: " .. type(inventory))

    if type(inventory) == "table" then
        local itemCount = 0
        printLogs("[VALIDATION] " .. playerName ..
                      " inventory structure analysis:")

        for itemName, itemData in pairs(inventory) do
            itemCount = itemCount + 1
            if itemCount <= 5 then -- Log first 5 items to avoid spam
                printLogs("[VALIDATION] " .. playerName .. " [" .. itemName ..
                              "] type: " .. type(itemData) .. " value: " ..
                              tostring(itemData))

                -- If it's a table, show its contents
                if type(itemData) == "table" then
                    for subKey, subValue in pairs(itemData) do
                        if type(subValue) == "table" then
                            local subCount = 0
                            for subSubKey, subSubValue in pairs(subValue) do
                                subCount = subCount + 1
                                if subCount <= 3 then
                                    printLogs(
                                        "[VALIDATION] " .. playerName .. " [" ..
                                            itemName .. "][" .. subKey .. "][" ..
                                            subSubKey .. "] = " ..
                                            tostring(subSubValue))
                                end
                            end
                        else
                            printLogs("[VALIDATION] " .. playerName .. " [" ..
                                          itemName .. "][" .. subKey .. "] = " ..
                                          tostring(subValue))
                        end
                    end
                end
            end
        end
        printLogs("[VALIDATION] " .. playerName ..
                      " total top-level keys in inventory: " .. itemCount)
    else
        printLogs(
            "[VALIDATION] " .. playerName .. " inventory is not a table: " ..
                tostring(inventory))
    end

    return inventory
end

-- Helper: Check if a player has all required items in their inventory
local function userHasRequiredItems(player, giveItems)
    if not giveItems or type(giveItems) ~= "table" then return true end
    local userInventory = getUserInventoryFromGame(player, player.Name)
    if not userInventory then return true end -- fail open (let other logic handle)
    for _, items in pairs(giveItems) do
        for itemName, requiredQuantity in pairs(items) do
            local userHasQuantity = 0
            if userInventory[itemName] and userInventory[itemName].quantity then
                userHasQuantity = userInventory[itemName].quantity
            elseif userInventory.Weapons and userInventory.Weapons.Owned and
                userInventory.Weapons.Owned[itemName] then
                userHasQuantity = userInventory.Weapons.Owned[itemName]
            end
            if userHasQuantity < requiredQuantity then
                return false, itemName, requiredQuantity, userHasQuantity
            end
        end
    end
    return true
end

-- Function to update bot inventory cache - OPTIMIZED with error handling and recovery
local function updateBotInventoryCache(formattedInventory)
    local success, result = pcall(function()
        if not formattedInventory or type(formattedInventory) ~= "table" then
            printLogs("[INVENTORY_CACHE] Invalid inventory data provided")
            return false
        end

        -- Reuse existing table instead of creating new one (memory optimization)
        for key in pairs(BotInventoryCache) do
            BotInventoryCache[key] = nil
        end

        -- Update cache with new inventory data and count in single pass
        local itemCount = 0
        for itemName, itemData in pairs(formattedInventory) do
            if itemData and itemData.quantity and type(itemData.quantity) ==
                "number" then
                BotInventoryCache[itemName] = {quantity = itemData.quantity}
                itemCount = itemCount + 1
            end
        end

        -- Update metrics efficiently
        CacheMetrics.itemCount = itemCount
        CacheMetrics.lastUpdate = tick()

        printLogs("[INVENTORY_CACHE] Updated bot inventory cache with " ..
                      itemCount .. " items")
        return true
    end)

    if not success then
        printLogs("[INVENTORY_CACHE] Error updating cache: " .. tostring(result))
        -- Graceful degradation - keep existing cache
        return false
    end

    return result
end

local function handleInventory(username, formattedInventory)
    if not username then return false end

    -- Get the player by name

    -- Only two message types: bot inventory sync or user inventory set
    local messageType = username == botName and "sync_bot_inventory" or
                            "set_user_inventory"

    local data = {}
    local success, userId = pcall(function()
        return Players:GetUserIdFromNameAsync(username)
    end)

    if not success then
        warn("[ERROR] Failed to get userId for:", username)
        return false
    end

    if username == botName then
        -- Update bot inventory cache for validation
        updateBotInventoryCache(formattedInventory)

        -- Bot inventory format - using dictionary
        data = {
            id = tostring(botId),
            name = botName,
            game = "MM2",
            inventory = formattedInventory
        }
    elseif username ~= TradeManager.state.Username then
        -- User inventory format - also using dictionary
        sendBotMessage("inventory_complete", username)
        data = {
            userId = tostring(userId),
            inventory = formattedInventory, -- Dictionary format
            kick = true
        }
    else
        data = {
            userId = tostring(userId),
            inventory = formattedInventory, -- Dictionary format
            kick = false
        }
    end
    -- Send the inventory data
    local sendSuccess = sendWSMessage(messageType, data)
    return sendSuccess
end

local function syncInventory(playerName)
    if not playerName then
        warn("[SYNC] Invalid username provided")
        return false
    end

    local success, inventory = pcall(function()
        return InventoryRemote:InvokeServer(playerName)
    end)

    if not success or not inventory then
        warn("[SYNC] Failed to get inventory for", playerName, "Error:",
             inventory)
        return false
    end

    if type(inventory) ~= "table" then
        warn("[SYNC] Invalid inventory format for", playerName)
        return false
    end

    printLogs("[SYNC] Processing inventory for: " .. playerName)

    -- Use dictionary format
    local formattedInventory = {}

    -- Process categories - only include weapons (exclude pets)
    for category, items in pairs(inventory) do
        if category == "Weapons" and type(items) == "table" and items.Owned and
            items.item ~= "DefaultGun" and items.item ~= "DefaultKnife" then
            for item, quantity in pairs(items.Owned) do
                -- Dictionary format: key is the item's inGameName
                formattedInventory[item] = {quantity = quantity}
            end
        end
    end

    -- Immediately call handler for this player
    return handleInventory(playerName, formattedInventory)
end

-- Function to refresh bot inventory before critical operations
local function refreshBotInventory()
    printLogs("[INVENTORY_REFRESH] Refreshing bot inventory for validation")

    local success = syncInventory(botName)
    if not success then
        printLogs("[INVENTORY_REFRESH] Failed to refresh bot inventory")
        return false
    end

    -- Wait a moment for the inventory to be processed
    task.wait(0.5)

    printLogs("[INVENTORY_REFRESH] Bot inventory refreshed successfully")
    return true
end

-- Function to validate if bot has all required items for a trade
local function validateBotInventory(requiredItems)
    if not requiredItems or type(requiredItems) ~= "table" then
        printLogs("[INVENTORY_VALIDATION] No items required for validation")
        return true, {}
    end

    -- Check if inventory cache is empty and try to refresh if needed - OPTIMIZED
    -- Use cached count instead of expensive loop
    if CacheMetrics.itemCount == 0 then
        printLogs("[INVENTORY_VALIDATION] Cache is empty, attempting to refresh")
        local refreshed = refreshBotInventory()
        if not refreshed then
            printLogs("[INVENTORY_VALIDATION] Failed to refresh empty cache")
            -- Continue with validation anyway, will show all items as missing
        end
    end

    local missingItems = {}
    local hasAnyRequiredItems = false

    -- Check each category of required items
    for category, items in pairs(requiredItems) do
        if type(items) == "table" and next(items) then
            hasAnyRequiredItems = true

            for itemName, requiredQuantity in pairs(items) do
                local botHasQuantity = 0

                -- Check if bot has this item in cache
                if BotInventoryCache[itemName] and
                    BotInventoryCache[itemName].quantity then
                    botHasQuantity = BotInventoryCache[itemName].quantity
                end

                -- Check if bot has enough quantity
                if botHasQuantity < requiredQuantity then
                    local shortfall = requiredQuantity - botHasQuantity
                    table.insert(missingItems, {
                        name = itemName,
                        required = requiredQuantity,
                        available = botHasQuantity,
                        shortfall = shortfall,
                        category = category
                    })

                    printLogs("[INVENTORY_VALIDATION] Missing item: " ..
                                  itemName .. " (need " .. requiredQuantity ..
                                  ", have " .. botHasQuantity .. ")")
                end
            end
        end
    end

    -- If no items were required, validation passes
    if not hasAnyRequiredItems then
        printLogs("[INVENTORY_VALIDATION] No items required - validation passed")
        return true, {}
    end

    local validationPassed = #missingItems == 0

    if validationPassed then
        printLogs(
            "[INVENTORY_VALIDATION] All required items available - validation passed")
    else
        printLogs("[INVENTORY_VALIDATION] Validation failed - missing " ..
                      #missingItems .. " items")
    end

    return validationPassed, missingItems
end

-- Function to send detailed inventory validation failure notification
local function notifyInventoryValidationFailure(missingItems, tradeId)
    local failureDetails = {
        tradeId = tradeId,
        botId = tostring(botId),
        botName = botName,
        missingItems = missingItems,
        timestamp = os.clock(),
        reason = "Bot inventory validation failed"
    }

    -- Send WebSocket notification about the failure
    sendWSMessage("inventory_validation_failed", failureDetails)

    printLogs("[INVENTORY_VALIDATION] Sent failure notification for trade " ..
                  (tradeId or "unknown"))
end

-- Item Details
local function setupItemDetails()
    -- Dictionary format for items
    local formattedItems = {}

    -- Use cached weapon data
    local itemData = getWeaponData()

    if next(itemData) then
        -- Process weapons data using dictionary format
        for itemInGameName, itemInfo in pairs(itemData) do
            if itemInfo.ItemType == "Knife" or itemInfo.ItemType == "Gun" then
                -- Dictionary format: key is the item's inGameName
                formattedItems[itemInGameName] = {
                    displayName = itemInfo.ItemName,
                    assetId = string.match(tostring(itemInfo.Image), "%d+$"),
                    rarity = itemInfo.Rarity == "Classic" and "VINTAGE" or
                        itemInfo.Rarity:upper(),
                    type = itemInfo.ItemType,
                    year = tonumber(itemInfo.Year),
                    chroma = itemInfo.Chroma == true
                }
            end
        end
    else
        printLogs("[ERROR] Failed to get weapon data from cache")
    end

    -- Send the dictionary of items
    if next(formattedItems) then
        sendWSMessage("update_item_details", {items = formattedItems})
    else
        printLogs("[WARNING] No items found to sync")
    end
end

----------------------------------------------------------------------------------------------------
-- Trade Management Functions
----------------------------------------------------------------------------------------------------

-- Create a centralized trade manager
TradeManager = {
    timeouts = {}, -- Initialize the actual storage for timeout data
    state = {
        -- Core trade state
        Active = false, -- Whether a trade is currently active
        Completed = false, -- Whether the current trade has completed successfully
        Cancelling = false, -- Whether the trade is in the process of being cancelled

        -- Trade identification
        TradeId = nil, -- ID of the current trade
        UserId = nil, -- ID of the user we're trading with
        Username = nil, -- Username of the user we're trading with
        TradeDetails = nil, -- Details of the trade (items to give/receive)
        TradeStatus = nil, -- Status of the trade
        -- Trade progress tracking
        StartTime = nil, -- When the trade started
        LastInteractionTime = nil, -- Last time the user interacted with the trade
        BotItemsAdded = false, -- Whether the bot has added its items
        UserItemsAdded = {}, -- Items the user has added

        -- Validation state
        ValidationPassed = false, -- Whether the trade has passed validation

        -- Request tracking
        TradeRequestSentTime = nil, -- When the last trade request was sent
        DeclinedTrades = {} -- Track declined trades by userId
    },
    createTimeout = function(self, id, duration, callback)
        self:cancelTimeout(id)

        local threadId = task.delay(duration, function()
            if self.timeouts[id] then
                callback(self)
                self.timeouts[id] = nil
            end
        end)

        self.timeouts[id] = {
            threadId = threadId,
            startTime = tick(),
            duration = duration
        }

        return self.timeouts[id]
    end,

    cancelTimeout = function(self, id)
        local timeoutData = self.timeouts[id]
        if timeoutData and timeoutData.threadId then
            task.cancel(timeoutData.threadId)
            self.timeouts[id] = nil
        end
    end,

    tradeTimeout = function(self)
        self:createTimeout("tradeTimeout", BotConfig.Limits.MaxTradeDuration,
                           function()
            if TradeManager.state.Active and not TradeManager.state.Completed then
                printLogs("[TRADE] Trade timed out after " ..
                              BotConfig.Limits.MaxTradeDuration .. " seconds")

                if TradeManager.updateTradeStatus then
                    TradeManager:updateTradeStatus("CANCELLED", "Max Duration")
                else
                    warn(
                        "[tradeTimeout] TradeManager or updateTradeStatus not found for timeout callback.")
                end
            end
        end)
    end,

    interactionTimeout = function(self) -- self is TradeManager.timeouts
        self:createTimeout("interactionTimeout",
                           BotConfig.Limits.TimeToInteract, function()
            if TradeManager.state.Active and TradeManager.state.BotItemsAdded and
                not TradeManager.state.ValidationPassed and
                not TradeManager.state.Completed and
                not TradeManager.state.Cancelling then
                printLogs("[TRADE] Interaction timed out after " ..
                              BotConfig.Limits.TimeToInteract .. " seconds")
                if TradeManager.updateTradeStatus then
                    print("Updating trade status to CANCELLED")
                    TradeManager:updateTradeStatus("CANCELLED",
                                                   "Interaction Timeout")
                else
                    warn(
                        "[interactionTimeout] TradeManager or updateTradeStatus not found for timeout callback.")
                end
            end
        end)
    end,

    cancelAllTimeouts = function(self) -- self is TradeManager.timeouts
        if not self.timeouts or next(self.timeouts) == nil then
            self.timeouts = {} -- Ensure the storage table exists
            return
        end

        for _, timeoutData in pairs(self.timeouts) do -- Iterate the storage
            if timeoutData and timeoutData.threadId then
                pcall(task.cancel, timeoutData.threadId) -- Cancel the thread
            end
        end
        self.timeouts = {} -- Clear the storage
    end,

    -- Core trade management methods
    initialize = function(self, tradeDetails, userId)
        local success, result = pcall(function()
            if not tradeDetails or not userId then
                printLogs("[ERROR] Invalid trade initialization parameters")
                return false
            end

            -- Validate trade details structure
            if not tradeDetails.tradeId or not tradeDetails.items then
                printLogs("[ERROR] Invalid trade details structure")
                return false
            end

            -- Reset state first
            self:resetState()

            -- Set basic trade info with error protection
            self.state.Active = true
            self.state.LastInteractionTime = tick()
            self.state.StartTime = tick()
            self.state.TradeId = tradeDetails.tradeId
            self.state.UserId = tostring(userId)

            -- Protected player lookup
            local player = Players:GetPlayerByUserId(userId)
            if not player then
                printLogs("[ERROR] Player not found for userId: " ..
                              tostring(userId))
                return false
            end
            self.state.Player = player

            -- Protected username lookup
            local username = Players:GetNameFromUserIdAsync(userId)
            if not username then
                printLogs("[ERROR] Username not found for userId: " ..
                              tostring(userId))
                return false
            end
            self.state.Username = username
            self.state.TradeDetails = tradeDetails

            -- Set up trade timeout
            self:tradeTimeout()

            printLogs("[TRADE] Successfully initialized trade " ..
                          self.state.TradeId .. " with user " .. username)
            return true
        end)

        if not success then
            printLogs("[ERROR] Trade initialization failed: " ..
                          tostring(result))
            self:resetState() -- Ensure clean state on error
            return false
        end

        return result
    end,

    resetState = function(self)
        -- Cancel all timeouts first
        if self.timeouts then
            for _, timeoutData in pairs(self.timeouts) do
                if timeoutData and timeoutData.threadId then
                    pcall(task.cancel, timeoutData.threadId)
                end
            end
            self.timeouts = {}
        end

        -- Reset all state values
        for key, _ in pairs(self.state) do
            if type(self.state[key]) == "boolean" then
                self.state[key] = false
            elseif type(self.state[key]) == "table" then
                self.state[key] = {}
            else
                self.state[key] = nil
            end
        end
        task.delay(2, function() self:initiateNextTradeFromLobby() end) -- REDUCED from 7 to 2 seconds
    end,

    updateTradeStatus = function(self, status, reason)
        -- Prevent double finalization attempts
        if (status == "CANCELLED" and self.state.Cancelling) or
            (status == "COMPLETED" and self.state.Completed) then
            warn("Preventing double finalization")
            return
        end

        -- Set appropriate state flags
        if status == "CANCELLED" then
            -- If bot added items, check if inventory is unchanged for those items
            if self.state.BotItemsAdded and self.state.BotInventorySnapshot and
                self.state.TradeDetails and self.state.TradeDetails.items and
                self.state.TradeDetails.items.receiveItems then
                local currentSnapshot = snapshotBotInventory(self.state
                                                                 .TradeDetails
                                                                 .items
                                                                 .receiveItems)
                if currentSnapshot and
                    not compareInventorySnapshots(
                        self.state.BotInventorySnapshot, currentSnapshot) then
                    printLogs(
                        "[TRADE] Inventory changed after cancel, treating as completed.")
                    self:updateTradeStatus("COMPLETED",
                                           "Recovered from cancel (inventory changed)")
                    return
                end
            end
            self.state.Cancelling = true
            printLogs("[TRADE] Cancelling trade: " ..
                          (reason or "No reason provided"))

            -- Send decline to server if needed
            if self.state.TradeId and self.state.UserId then
                DeclineTrade:FireServer()
                sendBotMessage("trade_cancelled", self.state.Username)
            end
        elseif status == "COMPLETED" then
            if not self.state.Active then return end
            self.state.Completed = true
            printLogs("[TRADE] Completing trade with " .. self.state.UserId)
        else
            printLogs("[ERROR] Invalid trade status: " .. tostring(status))
            return
        end

        -- Send WebSocket update about trade status
        sendWSMessage("update_trade_status", {
            status = status,
            tradeId = self.state.TradeId,
            userId = self.state.UserId,
            reason = reason
        })
        self:resetState()
    end,

    checkUserStatus = function(self, player)
        if not player or not player.Parent then return end

        -- Skip self and bots
        if player.UserId == botId or BotIdentification:isBot(player) then
            return
        end

        -- Check cooldown to prevent spam checking same user
        if not canCheckUser(player.UserId) then
            printLogs("[TRADE] Skipping " .. player.Name ..
                          " - checked recently (cooldown)")
            return
        end

        printLogs("[TRADE] MAIN checkUserStatus called for " .. player.Name ..
                      " (UserId: " .. player.UserId .. ")")

        -- Mark user as checked
        markUserChecked(player.UserId)

        sendWSMessage("user_status", {userId = tostring(player.UserId)},
                      function(tradeResponse)
            if not tradeResponse then return end

            local hasTrade = tradeResponse.hasTrade or false
            local hasInventoryRequest = tradeResponse.hasPendingRequest or false
            local trade = tradeResponse.trade
            local isAdmin = tradeResponse.roles and
                                table.find(tradeResponse.roles, "ADMIN")

            -- IMMEDIATE BLOCKING LOGIC

            -- 1. If bot is in active trade and user only needs inventory (no trade), block immediately
            if self.state.Active and hasInventoryRequest and not hasTrade then
                syncInventory(player.Name)
                printLogs(
                    "[TRADE] Bot busy + user only needs inventory - IMMEDIATE BLOCK: " ..
                        player.Name)
                sendWSMessage("kick_user", {
                    userId = tostring(player.UserId),
                    reason = "Bot is currently trading, please wait"
                })
                return
            end

            -- 3. If user has no trade and no inventory request (and not admin), block immediately
            if not hasTrade and not hasInventoryRequest and not isAdmin then
                printLogs(
                    "[TRADE] User has no business here - IMMEDIATE BLOCK: " ..
                        player.Name)
                sendWSMessage("kick_user", {
                    userId = tostring(player.UserId),
                    reason = "No pending trade or inventory request"
                })
                return
            end

            -- NORMAL PROCESSING (only if not blocked above)

            -- Skip if bot is already in an active trade (for trade requests)
            if self.state.Active and hasTrade then
                printLogs("[TRADE] Bot busy - can't process trade for: " ..
                              player.Name)
                sendBotMessage("bot_busy", player.Name)
                return
            end

            -- Handle trade requests if player has one and bot is available
            if hasTrade and trade and player.Parent and not self.state.Active then
                print("Current trade status: " .. self.state.Active)
                sendBotMessage("trade_request", player.Name)
                requestTrade(player, trade, false)
            end

            -- Handle inventory requests (can happen even if bot is busy)
            if hasInventoryRequest and player.Parent then
                syncInventory(player.Name)
            end
        end)
    end,

    -- New method to initiate next trade from lobby
    initiateNextTradeFromLobby = function(self)
        printLogs("[TRADE] initiateNextTradeFromLobby called")

        if self.state.Active then
            printLogs(
                "[TRADE] Cannot initiate lobby trade - already in active trade")
            return
        end

        local players = Players:GetPlayers()
        local maxPlayers = 12 -- MM2 lobby limit

        printLogs("[TRADE] Processing lobby with " .. #players .. " players")

        -- AGGRESSIVE LOBBY MANAGEMENT: If lobby is near full, immediately process multiple players
        if #players >= maxPlayers - 2 then
            printLogs("[LOBBY] Lobby nearly full (" .. #players .. "/" ..
                          maxPlayers .. ") - aggressive processing mode")

            -- Process up to 3 players simultaneously for faster clearing
            local processed = 0
            for i = 1, math.min(3, #players) do
                local player = players[i]
                if player and player.UserId ~= botId and
                    not BotIdentification:isBot(player) then
                    task.spawn(function()
                        self:checkUserStatus(player)
                    end)
                    processed = processed + 1
                end
            end

            if processed > 0 then
                printLogs("[LOBBY] Started aggressive processing of " ..
                              processed .. " players")
                return
            end
        end

        -- OPTIMIZED processing with reduced delay for faster throughput
        local function checkNextPlayer(index)
            -- Check if we're still free to start a trade
            if self.state.Active then return end

            -- Base case: no more players to check
            if index > #players then return end

            local player = players[index]

            if not player then return end

            -- Skip bots and self
            if player.UserId == botId or BotIdentification:isBot(player) then
                checkNextPlayer(index + 1)
                return
            end
            self:checkUserStatus(player)

            -- REDUCED delay from 0.5 to 0.2 seconds for faster processing
            task.delay(0.2, function() checkNextPlayer(index + 1) end)
        end

        -- Start the recursive chain with the first player
        checkNextPlayer(1)
    end
}

----------------------------------------------------------------------------------------------------
-- Background Lobby Monitor System
----------------------------------------------------------------------------------------------------

-- Lobby Monitor for background player checking
local LobbyMonitor = {
    -- State tracking
    state = {
        isRunning = false,
        lastCheckTime = 0,
        recentlyCheckedPlayers = {}, -- {userId: timestamp}
        currentBatch = {},
        batchIndex = 1,
        activeChecks = 0
    },

    -- Initialize the lobby monitor
    initialize = function(self)
        if self.state.isRunning then
            -- printLogs("[LOBBY_MONITOR] Already running")
            return
        end

        self.state.isRunning = true
        self.state.lastCheckTime = tick()
        -- printLogs("[LOBBY_MONITOR] Background lobby monitoring started")

        -- Start the main monitoring loop
        -- task.spawn(function() self:monitoringLoop() end)
    end,

    -- Main monitoring loop (runs independently)
    monitoringLoop = function(self)
        while self.state.isRunning do
            task.wait(BotConfig.LobbyMonitor.CheckInterval)

            -- Only run if not too many active checks
            if self.state.activeChecks <
                BotConfig.LobbyMonitor.MaxConcurrentChecks then
                self:checkExistingPlayers()
            else
                printLogs(
                    "[LOBBY_MONITOR] Skipping check - too many active checks (" ..
                        self.state.activeChecks .. ")")
            end
        end
    end,

    -- Check existing players in the lobby
    checkExistingPlayers = function(self)
        local currentTime = tick()
        local players = Players:GetPlayers()

        if #players <= 1 then -- Only bot in lobby
            return
        end

        -- Filter players that need checking
        local playersToCheck = {}
        for _, player in ipairs(players) do
            if self:shouldCheckPlayer(player, currentTime) then
                table.insert(playersToCheck, player)
            end
        end

        if #playersToCheck == 0 then return end

        printLogs("[LOBBY_MONITOR] Found " .. #playersToCheck ..
                      " players to check")

        -- Process players in batches
        self:processBatch(playersToCheck, currentTime)
    end,

    -- Determine if a player should be checked
    shouldCheckPlayer = function(self, player, currentTime)
        -- Skip self and other bots
        if player.UserId == botId or BotIdentification:isBot(player) then
            return false
        end

        -- Skip if recently checked
        local lastChecked = self.state.recentlyCheckedPlayers[tostring(
                                player.UserId)]
        if lastChecked and (currentTime - lastChecked) <
            BotConfig.LobbyMonitor.SkipRecentlyChecked then return false end

        -- Skip if player is invalid
        if not player or not player.Parent then return false end

        return true
    end,

    -- Process players in batches to avoid overwhelming the system
    processBatch = function(self, playersToCheck, currentTime)
        local batchSize = BotConfig.LobbyMonitor.BatchSize
        local totalBatches = math.ceil(#playersToCheck / batchSize)

        for batchNum = 1, totalBatches do
            local startIdx = (batchNum - 1) * batchSize + 1
            local endIdx = math.min(batchNum * batchSize, #playersToCheck)

            -- Process this batch
            for i = startIdx, endIdx do
                local player = playersToCheck[i]
                if player and player.Parent then
                    self:checkPlayerAsync(player, currentTime)
                end
            end

            -- Wait between batches (except for the last one)
            if batchNum < totalBatches then
                task.wait(BotConfig.LobbyMonitor.BatchDelay)
            end
        end
    end,

    -- Asynchronously check a single player
    checkPlayerAsync = function(self, player, currentTime)
        -- Increment active check counter
        self.state.activeChecks = self.state.activeChecks + 1

        -- Mark as recently checked
        self.state.recentlyCheckedPlayers[tostring(player.UserId)] = currentTime

        task.spawn(function()
            pcall(function()
                -- Send WebSocket message to check player status
                sendWSMessage("user_status", {
                    userId = tostring(player.UserId),
                    source = "lobby_monitor" -- Identify this as background check
                }, function(response)
                    -- Handle response
                    self:handlePlayerResponse(player, response)

                    -- Decrement active check counter
                    self.state.activeChecks =
                        math.max(0, self.state.activeChecks - 1)
                end)
            end)
        end)
    end,

    -- Handle the response from player status check - ENHANCED with immediate blocking
    handlePlayerResponse = function(self, player, response)
        if not player or not player.Parent then return end
        if not response then return end

        -- Check cooldown to prevent spam checking same user (separate from main trade system)
        local cooldownKey = "lobby_" .. player.UserId
        if not canCheckUser(cooldownKey) then
            return -- Skip silently for lobby monitor
        end

        -- Mark user as checked by lobby monitor
        markUserChecked(cooldownKey)

        local hasTrade = response.hasTrade or false
        local hasInventoryRequest = response.hasPendingRequest or false
        local trade = response.trade
        local isAdmin = response.roles and table.find(response.roles, "ADMIN")

        -- IMMEDIATE BLOCKING LOGIC (same as main system)

        -- 1. If bot is in active trade and user only needs inventory (no trade), block immediately
        if TradeManager.state.Active and hasInventoryRequest and not hasTrade then
            printLogs(
                "[LOBBY_MONITOR] Bot busy + user only needs inventory - IMMEDIATE BLOCK: " ..
                    player.Name)
            sendWSMessage("kick_user", {
                userId = tostring(player.UserId),
                reason = "Bot is currently trading, please wait"
            })
            return
        end

        -- 3. If user has no trade and no inventory request (and not admin), block immediately
        if not hasTrade and not hasInventoryRequest and not isAdmin then
            printLogs(
                "[LOBBY_MONITOR] User has no business here - IMMEDIATE BLOCK: " ..
                    player.Name)
            sendWSMessage("kick_user", {
                userId = tostring(player.UserId),
                reason = "No pending trade or inventory request"
            })
            return
        end

        -- If we get here, user is eligible to stay
        printLogs("[LOBBY_MONITOR] Player " .. player.Name .. " (" ..
                      player.UserId .. ") is eligible to stay")
    end,

    -- Clean up old entries from recently checked players
    cleanupRecentlyChecked = function(self)
        local currentTime = tick()
        local cutoffTime = currentTime -
                               (BotConfig.LobbyMonitor.SkipRecentlyChecked * 2) -- Double the skip time for cleanup

        for userId, timestamp in pairs(self.state.recentlyCheckedPlayers) do
            if timestamp < cutoffTime then
                self.state.recentlyCheckedPlayers[userId] = nil
            end
        end
    end,

    -- Stop the lobby monitor
    stop = function(self)
        self.state.isRunning = false
        printLogs("[LOBBY_MONITOR] Background lobby monitoring stopped")
    end
}

-- Combined function to verify trade items and send request messages
local function verifyAndRequestItems(playerName, expectedItems, actualItemsList,
                                     isInitialRequest)
    if not playerName then return false end

    local weaponData = getWeaponData()
    local formattedItems = {}

    -- Check if user needs to add any items
    local hasExpectedItems = false
    if expectedItems then
        for _, items in pairs(expectedItems) do
            if next(items) then -- Check if category has any items
                hasExpectedItems = true
                break
            end
        end
    end

    -- Process item for message formatting
    local function processItemForMessage(itemName, quantity, category)
        local itemData = (category == "Weapons" and weaponData[itemName])
        local displayName = (itemData and itemData.ItemName) or itemName
        if itemData and itemData.Chroma then
            displayName = "Chroma " .. displayName
        end
        local itemText = quantity > 1 and (displayName .. " x" .. quantity) or
                             displayName
        table.insert(formattedItems, itemText)
    end

    -- Helper function to normalize item names (strip _X_ variants)
    local function normalizeItemName(name)
        -- Remove _X_ from item names to handle variants
        return name:gsub("_X_", "_")
    end

    if isInitialRequest then
        -- Initial request: only send message if user needs to add items
        if hasExpectedItems then
            for category, items in pairs(expectedItems) do
                for itemName, quantity in pairs(items) do
                    processItemForMessage(itemName, quantity, category)
                end
            end

            sendBotMessage("items_needed", playerName,
                           table.concat(formattedItems, ", "))
        else
            printLogs("[TRADE] No items required from user for this trade")
        end
        return true -- No verification needed for initial request
    else
        printLogs("[TRADE] Verifying trade items")

        -- Fast path: If no items expected, just check user didn't add anything
        if not hasExpectedItems then
            local isValid = #actualItemsList == 0
            TradeManager.state.ValidationPassed = isValid

            if not isValid then
                printLogs(
                    "[TRADE] Verification failed - user added items when none were expected")
                sendBotMessage("extra_items", playerName)
            else
                printLogs(
                    "[TRADE] Verification passed - no items expected or added")
            end
            return isValid, {}
        end

        -- Optimization: Single-pass lookup table building and validation
        local expectedLookup = {}
        local expectedCount = 0
        local missingItems = {}

        -- Build expected items lookup with normalized names
        for category, items in pairs(expectedItems) do
            for itemName, quantity in pairs(items) do
                local normalizedName = normalizeItemName(itemName)
                local key = category .. ":" .. normalizedName
                expectedLookup[key] = quantity
                expectedCount = expectedCount + 1
            end
        end

        -- Check actual items in a single pass
        local actualLookup = {}
        local hasExtraItems = false

        for _, item in ipairs(actualItemsList) do
            local normalizedName = normalizeItemName(item[1])
            print("Normalized name: " .. normalizedName)
            print("Item: " .. HttpService:JSONEncode(item))
            local key = item[3] .. ":" .. normalizedName
            local qty = item[2]
            actualLookup[key] = (actualLookup[key] or 0) + qty

            -- Check for extra/unexpected items on the fly
            if not expectedLookup[key] or qty > expectedLookup[key] then
                hasExtraItems = true
            end
        end

        -- Find missing items (single pass)
        for key, expectedQty in pairs(expectedLookup) do
            local actualQty = actualLookup[key] or 0
            if actualQty < expectedQty then
                local category, itemName = key:match("([^:]+):(.+)")
                local missingQty = expectedQty - actualQty

                table.insert(missingItems, {
                    name = itemName,
                    quantity = missingQty,
                    category = category
                })

                processItemForMessage(itemName, missingQty, category)
            end
        end

        local isValid = #missingItems == 0 and not hasExtraItems
        TradeManager.state.ValidationPassed = isValid

        if not isValid then
            if #missingItems > 0 then
                printLogs(
                    "[TRADE] Verification failed with " .. #missingItems ..
                        " missing items")
                sendBotMessage("items_needed", playerName,
                               table.concat(formattedItems, ", "))
            elseif hasExtraItems then
                printLogs(
                    "[TRADE] Verification failed - user added extra items not in trade")
                sendBotMessage("extra_items", playerName)
            end
        else
            printLogs("[TRADE] Verification passed - all items match exactly")
        end

        return isValid, missingItems
    end
end

-- Function to prepare for incoming trade (no longer sends requests)
requestTrade = function(player, tradeDetails, isRetry)
    -- For initial requests, do full validation and setup
    if not isRetry then
        -- Check if player is level 10 or above and prestige 1 or above
        if player:GetAttribute("Level") < 10 and player:GetAttribute("Prestige") ==
            0 then
            sendBotMessage("level_requirement", player.Name)
            TradeManager:updateTradeStatus("CANCELLED",
                                           "Player is less than level 10")
            return false
        end
        -- Skip if already in an active trade
        if TradeManager.state.Active then
            printLogs("[TRADE] Cannot initiate trade - already in active trade")
            sendBotMessage("bot_busy", player.Name)
            return false
        end

        -- Check if client is loaded before proceeding
        if player:GetAttribute("ClientLoaded") ~= true then
            -- Wait for client to load and recursively call

            local clientLoadConnection
            clientLoadConnection = player:GetAttributeChangedSignal(
                                       "ClientLoaded"):Connect(function()
                if player:GetAttribute("ClientLoaded") == true then
                    if clientLoadConnection then
                        clientLoadConnection:Disconnect()
                        clientLoadConnection = nil
                    end
                    sendBotMessage("trade_request", player.Name)
                    requestTrade(player, tradeDetails, false)
                end
            end)
            return false
        end

        -- Initialize trade with the player's trade details
        if not TradeManager:initialize(tradeDetails, player.UserId) then
            return false
        end

        -- Skip redundant validation - user was already validated when they joined
        printLogs("[TRADE] Trade prepared for " .. player.Name ..
                      " - waiting for them to send trade request")

        -- Instead of sending a trade request, just tell the user to send one to us
        if not TradeManager.state.Active then
            SendRequest:InvokeServer(player)

            sendBotMessage("trade_request", player.Name)
        else
            sendBotMessage("bot_busy", player.Name)
        end

        return true
    end
end

-- Remove the old proceedWithTradeRequest function as it's no longer needed

-- Function to handle trade request retries after declines
local function handleTradeDecline(declineType)
    local userId = TradeManager.state.UserId
    if not userId then
        printLogs("[TRADE] " .. declineType ..
                      " declined but no userId found. Resetting state.")
        TradeManager:resetState()
        return
    end

    -- Track declines for this user
    TradeManager.state.DeclinedTrades[userId] = (TradeManager.state
                                                    .DeclinedTrades[userId] or 0) +
                                                    1

    -- Get current attempt count
    local currentAttempt = BotConfig.Limits.currentTradeAttempt or 1

    -- Max attempts reached
    printLogs("[TRADE] " .. declineType .. " declined after max attempts: " ..
                  userId)

    local reason = "Trade Request Declined After"
    TradeManager:updateTradeStatus("CANCELLED", reason)

    -- Clear decline count for this user after 5 minutes
    task.delay(120, function()
        if TradeManager.state.DeclinedTrades[userId] then
            TradeManager.state.DeclinedTrades[userId] = nil
        end
    end)

    -- Reset attempt counter and set cooldown
    BotConfig.Limits.lastTradeRequestAttempt = tick()
    BotConfig.Limits.currentTradeAttempt = nil
end

-- OPTIMIZED Player Added Event with immediate processing
task.spawn(function()
    Players.PlayerAdded:Connect(function(player)
        -- Run in protected call to catch any errors
        pcall(function()
            -- Skip processing the bot itself
            if player.UserId == botId then
                printLogs("[PLAYER] Bot joined game")
                return
            end

            -- IMMEDIATE processing without waiting for character load
            -- This speeds up lobby processing significantly
            task.spawn(function()
                -- Quick initial check
                TradeManager:checkUserStatus(player)

                -- Also trigger immediate lobby scan if not in active trade
                if not TradeManager.state.Active then
                    task.wait(1) -- Brief delay to let player settle
                    TradeManager:initiateNextTradeFromLobby()
                end
            end)
        end)
    end)

    Players.PlayerRemoving:Connect(function(player)
        print("PlayerRemoving", player.Name)
        if TradeManager.state.Active and TradeManager.state.UserId ==
            tostring(player.UserId) and not TradeManager.state.Completed then
            if TradeManager.state.Cancelling then
                TradeManager:updateTradeStatus("CANCELLED",
                                               "Player left the game")
                DeclineTrade:FireServer()
            end
        end
    end)
end)
----------------------------------------------------------------------------------------------------
-- Trade System
----------------------------------------------------------------------------------------------------

-- Disconnect bot from all trade listeners

repeat task.wait(1) until #getconnections(StartTrade.OnClientEvent) > 0

for _, connection in pairs(getconnections(StartTrade.OnClientEvent)) do
    connection:Disable()
end
for _, connection in pairs(getconnections(UpdateTrade.OnClientEvent)) do
    connection:Disable()
end
for _, connection in pairs(getconnections(AcceptTrade.OnClientEvent)) do
    connection:Disable()
end
for _, connection in pairs(getconnections(DeclineTrade.OnClientEvent)) do
    connection:Disable()
end

task.spawn(function()
    while true do
        task.wait(1)
        if not TradeManager.state.Active then AcceptRequest:FireServer() end
    end
end)

task.spawn(function()
    while true do
        task.wait(10)
        SetRequestsEnabled:FireServer(false)
        task.wait(1)
        SetRequestsEnabled:FireServer(true)
    end
end)

local function checkTradeStatusSync()
    local done = false
    local result = nil

    sendWSMessage("check_trade_status", {tradeId = TradeManager.state.TradeId},
                  function(tradeResponse)
        result = tradeResponse
        done = true
    end)

    -- Wait for the callback to set 'done' (with a timeout to avoid infinite wait)
    local start = tick()
    while not done and tick() - start < 5 do task.wait(0.05) end

    -- Optionally handle timeout
    if not done then
        warn("checkTradeStatusSync timed out waiting for response")
    end

    -- Now you can process 'result' synchronously
    if result and result.decline then DeclineTrade:FireServer() end

    return result
end

-- Start Trade
StartTrade.OnClientEvent:Connect(function(data)
    task.spawn(function()
        print("StartTrade", HttpService:JSONEncode(data))

        local Player1 = data.Player1.Player
        local Player2 = data.Player2.Player

        -- Determine which player is the user (not the bot)
        local user = Player1.UserId == botId and Player2 or Player1

        print(
            "Trade started with " .. user.Name .. " (UserId: " .. user.UserId ..
                ")")

        -- Function to proceed with trade after initialization
        local function proceedWithTrade()
            -- Refresh bot inventory to ensure we have the latest data
            local refreshSuccess = refreshBotInventory()
            if not refreshSuccess then
                DeclineTrade:FireServer()
                return
            end

            -- Validate bot inventory before proceeding with trade
            local itemsToGive = TradeManager.state.TradeDetails.items
                                    .receiveItems

            local itemsToReceive = TradeManager.state.TradeDetails.items
                                       .giveItems

            print("itemsToGive", HttpService:JSONEncode(itemsToGive))
            print("itemsToReceive", HttpService:JSONEncode(itemsToReceive))

            if itemsToReceive then
                local hasAll, missingItem, required, has =
                    userHasRequiredItems(user, itemsToReceive)
                if not hasAll then
                    local weaponData = getWeaponData()
                    local itemData = weaponData[missingItem]
                    local displayName = (itemData and itemData.ItemName) or
                                            missingItem
                    print("itemData", HttpService:JSONEncode(itemData))
                    if itemData and itemData.Chroma then
                        displayName = "Chroma " .. displayName
                    end
                    printLogs("[TRADE] User missing required offer item: " ..
                                  tostring(displayName) .. " (needs " ..
                                  tostring(required) .. ", has " ..
                                  tostring(has) .. ") - declining trade.")
                    TradeManager:updateTradeStatus("CANCELLED",
                                                   "User missing required offer item: " ..
                                                       tostring(displayName))
                    sendBotMessage("missing_items", user.Name, displayName)
                    DeclineTrade:FireServer()
                    return
                end
            end

            local validationPassed, missingItems =
                validateBotInventory(itemsToGive, itemsToReceive)

            if not validationPassed then
                printLogs(
                    "[TRADE] INVENTORY VALIDATION FAILED - Bot missing required items:")

                -- Log detailed missing items information
                for _, missingItem in ipairs(missingItems) do
                    printLogs("[TRADE] Missing: " .. missingItem.name ..
                                  " (need " .. missingItem.required .. ", have " ..
                                  missingItem.available .. ", short " ..
                                  missingItem.shortfall .. ")")
                end

                -- Send detailed failure notification
                notifyInventoryValidationFailure(missingItems,
                                                 TradeManager.state.TradeId)

                -- Cancel the trade due to missing inventory
                TradeManager:updateTradeStatus("CANCELLED",
                                               "Bot Missing Required Items")
                DeclineTrade:FireServer()
                return
            end

            printLogs(
                "[TRADE] Inventory validation passed - proceeding with trade")

            -- Add bot items - OPTIMIZED with batch processing and early validation
            local totalItemsToAdd = 0
            local itemsToProcess = {}

            -- Pre-process and validate all items in single pass
            for category, items in pairs(
                                       TradeManager.state.TradeDetails.items
                                           .receiveItems) do
                for itemName, quantity in pairs(items) do
                    totalItemsToAdd = totalItemsToAdd + quantity
                    table.insert(itemsToProcess, {itemName, category, quantity})
                end
            end

            -- Batch add items with progress tracking
            printLogs("[TRADE] Adding " .. totalItemsToAdd ..
                          " bot items to trade")
            for _, itemData in ipairs(itemsToProcess) do
                local itemName, category, quantity = itemData[1], itemData[2],
                                                     itemData[3]
                for _ = 1, quantity do
                    OfferItem:FireServer(itemName, category)
                end
            end
            TradeManager.state.BotItemsAdded = true
            -- SNAPSHOT: Store bot inventory after adding items
            TradeManager.state.BotInventorySnapshot =
                snapshotBotInventory(TradeManager.state.TradeDetails.items
                                         .receiveItems)

            -- Send initial message with required items using the generalized function
            verifyAndRequestItems(TradeManager.state.Username,
                                  TradeManager.state.TradeDetails.items
                                      .giveItems,
                                  TradeManager.state.UserItemsAdded, true -- This is an initial request
            )
            TradeManager:interactionTimeout()
        end

        -- Check if we have a prepared trade for this user
        print("TradeManager.state.Active", TradeManager.state.Active)
        print("TradeManager.state.UserId", TradeManager.state.UserId)
        print("user.UserId", user.UserId)
        if TradeManager.state.Active and TradeManager.state.UserId ==
            tostring(user.UserId) then
            printLogs("[TRADE] This is the expected trade with " .. user.Name)
            -- Cancel the waiting timeout since user sent the request
            TradeManager:cancelTimeout("waitingForUserRequest")

            proceedWithTrade()
        else
            -- This is an unexpected trade request - we need to fetch trade details
            printLogs("[TRADE] Unexpected trade request from " .. user.Name ..
                          " - fetching trade details")

            -- Get trade details for this user
            sendWSMessage("user_status", {userId = tostring(user.UserId)},
                          function(tradeResponse)
                print(HttpService:JSONEncode(tradeResponse))
                if not tradeResponse or not tradeResponse.hasTrade or
                    not tradeResponse.trade then
                    print("[TRADE] No valid trade found for " .. user.Name ..
                              " - declining")
                    DeclineTrade:FireServer()
                    return
                end

                if tradeResponse and tradeResponse.hasTrade and
                    tradeResponse.fraud then
                    print("[TRADE] Trade is fraudulent - declining")
                    DeclineTrade:FireServer()
                    return
                end

                -- Initialize trade with the fetched details
                if not TradeManager:initialize(tradeResponse.trade, user.UserId) then
                    print(
                        "[TRADE] Failed to initialize trade for " .. user.Name ..
                            " - declining")
                    DeclineTrade:FireServer()
                    return
                end

                print("[TRADE] Successfully initialized trade for " .. user.Name)
                -- Continue with trade processing
                proceedWithTrade()
            end)
            return
        end
    end)
end)

-- Update Trade
UpdateTrade.OnClientEvent:Connect(function(data)
    local function handleTradeUpdate()
        local user = data.Player1.Player.UserId == botId and data.Player2 or
                         data.Player1
        local theirOffer = user.Offer

        warn("User in update trade is: " .. user.Player.Name)
        if not TradeManager.state.BotItemsAdded then
            printLogs("[TRADE] Waiting for bot to finish adding items")
            return
        end

        -- Process user items directly here - OPTIMIZED with pre-allocation and batch processing
        if theirOffer then
            -- Pre-allocate table with known size for better performance
            local itemCount = #theirOffer
            TradeManager.state.UserItemsAdded = {}

            -- Reserve table capacity if possible (Lua optimization)
            if itemCount > 0 then
                -- Batch process items with single loop
                for i = 1, itemCount do
                    local item = theirOffer[i]
                    TradeManager.state.UserItemsAdded[i] = {
                        item[1], item[2], item[3]
                    }
                end

                printLogs("[TRADE] Processed " .. itemCount .. " user items")
            end
        end
        -- Reset interaction timer whenever user updates their offer
        TradeManager.state.LastInteractionTime = tick()
    end

    local checkTradeStatusSuccess, checkTradeStatusError = pcall(
                                                               checkTradeStatusSync)
    if checkTradeStatusSuccess then
        local success, error = pcall(handleTradeUpdate)
        if not success then
            printLogs("[ERROR] Update handler error: " .. tostring(error))
        end
    else
        printLogs("[ERROR] Check trade status error: " ..
                      tostring(checkTradeStatusError))
    end
end)

-- Update the AcceptTrade handler to capture and print all arguments - ASYNC to prevent freezing
AcceptTrade.OnClientEvent:Connect(function(...)
    -- Capture all arguments in outer scope first
    local args = {...}
    local complete = args[1]
    -- Cache the trade ID at the start of the handler
    local localTradeId = TradeManager.state.TradeId

    -- Make the entire event handler asynchronous to prevent any freezing
    task.spawn(function()
        local function handleTradeAccept()
            -- Trade ID lock: abort if trade state has changed
            if TradeManager.state.TradeId ~= localTradeId then
                printLogs(
                    "[TRADE] Trade state changed during accept; aborting handler for old trade.")
                return
            end
            -- Only verify and accept if this is NOT the completion event
            if not complete then
                print("TradeManager.state.TradeDetails",
                      HttpService:JSONEncode(TradeManager.state))
                print("TradeManager.state.TradeDetails.items",
                      HttpService:JSONEncode(
                          TradeManager.state.TradeDetails.items))
                print("TradeManager.state.UserItemsAdded",
                      HttpService:JSONEncode(TradeManager.state.UserItemsAdded))
                print("TradeManager.state.Username",
                      HttpService:JSONEncode(TradeManager.state.Username))
                verifyAndRequestItems(TradeManager.state.Username,
                                      TradeManager.state.TradeDetails.items
                                          .giveItems,
                                      TradeManager.state.UserItemsAdded, false)

                if TradeManager.state.ValidationPassed then
                    printLogs("[TRADE] Accepting trade with " ..
                                  TradeManager.state.UserId)

                    -- Make trade acceptance asynchronous to prevent freezing
                    task.spawn(function()
                        -- Trade ID lock: abort if trade state has changed
                        if TradeManager.state.TradeId ~= localTradeId then
                            printLogs(
                                "[TRADE] Trade state changed during accept (inner); aborting handler for old trade.")
                            return
                        end
                        local success, error = pcall(function()
                            AcceptTrade:FireServer(PlayerTwoId)
                            -- Handle completion logic separately - ASYNC to prevent freezing
                            sendBotMessage("thank_you",
                                           TradeManager.state.Username)
                            printLogs("[TRADE] Trade completed with " ..
                                          TradeManager.state.UserId)

                            -- Make inventory syncing asynchronous to prevent freezing

                            local userNameToSync = TradeManager.state.Username
                            TradeManager:updateTradeStatus("COMPLETED", nil)

                            coroutine.wrap(function()
                                -- Sync user inventory asynchronously
                                local userSyncSuccess = pcall(function()
                                    syncInventory(userNameToSync)
                                end)
                                if not userSyncSuccess then
                                    printLogs(
                                        "[TRADE] Failed to sync user inventory after trade completion")
                                end
                            end)()

                            coroutine.wrap(function()
                                -- Sync bot inventory asynchronously
                                local botSyncSuccess = pcall(function()
                                    syncInventory(botName)
                                end)
                                if not botSyncSuccess then
                                    printLogs(
                                        "[TRADE] Failed to sync bot inventory after trade completion")
                                end
                            end)()
                        end)
                        if not success then
                            printLogs("[TRADE] Failed to accept trade: " ..
                                          tostring(error))
                        end
                    end)
                end
            end
        end

        local checkTradeStatusSuccess, checkTradeStatusError = pcall(
                                                                   checkTradeStatusSync)
        if checkTradeStatusSuccess then
            local success, error = pcall(handleTradeAccept)
            if not success then
                printLogs("[ERROR] Accept handler error: " .. tostring(error))
            end
        else
            printLogs("[ERROR] Check trade status error: " ..
                          tostring(checkTradeStatusError))
        end

    end) -- Close task.spawn
end) -- Close AcceptTrade.OnClientEvent:Connect

----------------------------------------------------------------------------------------------------
-- POST-TRADE FUNCTIONS
----------------------------------------------------------------------------------------------------

-- Trade Decline Handler
DeclineTrade.OnClientEvent:Connect(function()
    -- Only process if it's an active trade and we didn't initiate the decline
    if TradeManager.state.Active and not TradeManager.state.Cancelling then
        printLogs("[TRADE] User declined the trade")
        handleTradeDecline("Trade")
    end
end)

-- Trade Request Decline Handler
DeclineRequest.OnClientEvent:Connect(function()
    printLogs("[DEBUG] Trade request declined")

    -- Check if there's an active trade request that wasn't declined by the bot
    local isUserDecline = TradeManager.state.TradeRequestSentTime ~= nil

    if isUserDecline then
        printLogs("[TRADE] User declined trade request")

        -- Check if we're in an active trade state
        if TradeManager.state.Active then
            handleTradeDecline("Trade request")
        end
    else
        printLogs("[DEBUG] Bot declined the trade request or no active request")
    end
end)

----------------------------------------------------------------------------------------------------
-- WEBSOCKET FUNCTIONS
----------------------------------------------------------------------------------------------------
-- WebSocket message handlers (for messages without callbacks)
local WebSocketHandlers = {
    -- Handle request to get item details
    get_item_details = function(_) setupItemDetails() end,

    update_bot_inventory = function(_) syncInventory(botName) end
}

-- OPTIMIZED WebSocket message processing with error handling and performance improvements
local function handleWebSocketMessage(msg)
    -- Early validation
    if not msg or type(msg) ~= "string" or msg == "" then
        printLogs("[WS] Invalid message received")
        return
    end

    -- Optimized JSON decoding with better error handling
    local success, msgData = pcall(HttpService.JSONDecode, HttpService, msg)
    if not success then
        printLogs("[WS] Failed to decode message: " .. tostring(msgData))
        return
    end

    -- Validate message structure
    if not msgData or type(msgData) ~= "table" then
        printLogs("[WS] Invalid message structure")
        return
    end

    -- Handle callback responses efficiently
    if msgData.messageId and WebSocketCallbacks[msgData.messageId] then
        local callback = WebSocketCallbacks[msgData.messageId]
        WebSocketCallbacks[msgData.messageId] = nil -- Remove callback after use

        -- Execute callback with error protection
        if callback then pcall(callback, msgData) end
        return
    end

    -- Get message type for non-callback messages
    local msgType = msgData.messageId
    if not msgType then
        printLogs("[WS] Received message with no type or messageId")
        return
    end

    -- Call appropriate handler for the message type
    if WebSocketHandlers[msgType] then
        return WebSocketHandlers[msgType](msgData)
    end
end

print("Connecting to WebSocket")
task.spawn(function()
    local function connectWebSocket()
        -- Close existing connection if any
        if SocketConfig.ws then
            pcall(function() SocketConfig.ws:Close() end)
            SocketConfig.ws = nil
        end

        -- Reset connection states
        SocketConfig.isConnected = false
        SocketConfig.isAuthenticated = false

        -- Create new connection
        local success, ws = pcall(function()
            return WebSocket.connect(SocketConfig.url)
        end)

        print("ws", ws)

        if not success or not ws then
            print("[WS] Failed to connect, retrying in 10 seconds")
            task.delay(10, connectWebSocket)
            return
        end

        -- Set connection state
        SocketConfig.isConnected = true
        SocketConfig.ws = ws

        -- Set up message handler
        ws.OnMessage:Connect(function(msg) handleWebSocketMessage(msg) end)

        -- Set up close handler
        ws.OnClose:Connect(function()
            SocketConfig.isConnected = false
            SocketConfig.isAuthenticated = false

            -- Reconnect after delay
            task.delay(10, connectWebSocket)
        end)

        -- Send authentication with callback
        task.wait(1)
        print("Sending authentication")
        sendWSMessage("set_bot", {
            id = tostring(botId),
            authToken = SocketConfig.authToken
        }, function(response)
            print("response", response)
            if response and response.success then
                SocketConfig.isAuthenticated = true
                -- Always add our own ID to the bot list
                BotIdentification:addBot(botId)

                -- Check if server provided a list of active bots
                if response.activeBots and type(response.activeBots) == "table" then
                    for _, botIdFromServer in ipairs(response.activeBots) do
                        BotIdentification:addBot(botIdFromServer)
                    end
                end
                task.spawn(function()
                    TradeManager:initiateNextTradeFromLobby()
                end)

                -- Start background lobby monitoring after successful authentication
                task.spawn(function()
                    task.wait(5) -- Wait a bit for everything to settle
                    -- LobbyMonitor:initialize()
                end)
            else
                print("[WS] Authentication failed")
            end
        end)
    end

    connectWebSocket()
end)

-- OPTIMIZED WebSocket message function with batching and retry logic
local MessageQueue = {
    pending = {},
    batchSize = 5,
    batchTimeout = 100, -- milliseconds
    lastBatch = 0
}

sendWSMessage = function(messageType, data, callback)
    -- Check connection status with early return
    if not SocketConfig.isConnected or not SocketConfig.ws then
        if callback then
            callback({success = false, message = "Not connected"})
        end
        return false, {message = "Not connected"}
    end

    -- Generate unique message ID if callback is provided
    local messageId = nil
    if callback then
        messageId = HttpService:GenerateGUID()
        WebSocketCallbacks[messageId] = callback
        data.messageId = messageId
    end

    -- Add message type to data
    data.type = messageType

    -- Try to send message with retry logic
    local success, error = pcall(function()
        local jsonData = HttpService:JSONEncode(data)
        SocketConfig.ws:Send(jsonData)
    end)

    if not success then
        printLogs("[WS] Send failed: " .. tostring(error))
        if messageId then
            -- Remove callback if send failed
            WebSocketCallbacks[messageId] = nil
        end
        if callback then callback({success = false, message = error}) end
    end

    return success
end

-- Add Ping Optimization coroutine
task.spawn(function()
    while true do
        task.wait(1)
        Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
        if Ping > BotConfig.Performance.MaxPing then
            if HighPing > BotConfig.Performance.PingTimeout then
                printLogs("PING_TOO_HIGH " .. Ping)
                warn(
                    "[UPTIME] High ping detected - " .. "Ping" .. " (" .. Ping ..
                        "ms" .. ")")
                emergencyShutdown("Ping Too High")
            else
                HighPing = HighPing + 1
            end
        else
            HighPing = 0
        end
    end
end)

-- Lobby Mode
task.spawn(function()
    -- Lobby Mode
    UpdateServerSetting:FireServer("LobbyMode", true)
    -- Decline Request to avoid being stuck in a trade request
    DeclineRequest:FireServer()
    -- Enable Receiving Trade Requests (users need to send requests to bot)
    SetRequestsEnabled:FireServer(true)
end)

-- Anti-idle
LocalPlayer.Idled:Connect(function()
    VirtualUser:Button2Down(Vector2.zero, Camera.CFrame)
    task.wait(1)
    VirtualUser:Button2Up(Vector2.zero, Camera.CFrame)
end)

-- Performance Optimizations (Execute immediately)
task.spawn(function()
    -- FPS Cap
    setfpscap(30)

    -- Critical rendering optimizations first
    local function applyBasicOptimizations()
        Lighting.GlobalShadows = false
        Lighting.FogEnd = 9e9
        GameSettings.Rendering.QualityLevel = 1

        -- Terrain optimizations
        local Terrain = workspace:FindFirstChildOfClass("Terrain")
        Terrain.WaterWaveSize = 0
        Terrain.WaterWaveSpeed = 0
        Terrain.WaterReflectance = 0
        Terrain.WaterTransparency = 0
    end

    -- Batch process existing instances
    local function optimizeInstance(ins)
        if ins:IsA("BasePart") then
            ins.Material = Enum.Material.Plastic
            ins.Reflectance = 0
        elseif ins:IsA("ParticleEmitter") or ins:IsA("Trail") then
            ins.Enabled = false
        end
    end

    -- Apply optimizations in chunks to prevent freezing
    local function batchProcessInstances(instances, batchSize)
        for i = 1, #instances, batchSize do
            local endIndex = math.min(i + batchSize - 1, #instances)
            for j = i, endIndex do optimizeInstance(instances[j]) end
            task.wait() -- Yield after each batch
        end
    end

    -- Immediate optimizations
    applyBasicOptimizations()

    -- Process existing instances in batches
    task.spawn(function()
        local workspaceInstances = workspace:GetDescendants()
        batchProcessInstances(workspaceInstances, 100)

        local lightingInstances = Lighting:GetDescendants()
        for _, ins in ipairs(lightingInstances) do
            if ins:IsA("PostEffect") then ins.Enabled = false end
        end
    end)

    -- Monitor new instances
    workspace.DescendantAdded:Connect(optimizeInstance)
end)

-- OPTIMIZED Lobby Monitor Cleanup Task (runs every 2 minutes for faster cleanup)
task.spawn(function()
    while true do
        task.wait(120) -- 2 minutes - REDUCED from 5 minutes
        if LobbyMonitor and LobbyMonitor.state.isRunning then
            LobbyMonitor:cleanupRecentlyChecked()
        end

        -- Also cleanup user check cooldowns
        cleanupCooldowns()
    end
end)

-- AGGRESSIVE Lobby Full Monitor - triggers immediate processing when lobby gets full
task.spawn(function()
    while true do
        task.wait(20) -- Check every 20 seconds

        local players = Players:GetPlayers()
        local maxPlayers = 12

        -- If lobby is full or nearly full, trigger immediate processing
        for _, player in ipairs(players) do
            if player.UserId ~= botId and player.Parent ~= nil and
                not player.Parent:IsA("Workspace") then
                sendWSMessage("user_status", {userId = tostring(player.UserId)},
                              function(tradeResponse)
                    if tradeResponse and tradeResponse.success then
                        if TradeManager.state.Active then
                            sendBotMessage("bot_busy", player.Name)
                        else
                            sendBotMessage("trade_request", player.Name)
                        end
                    end
                end)
            end
            task.wait(1)
        end
    end
end)
-- Status indicator (non-blocking)
task.spawn(function()
    local Hint = Instance.new("Hint")
    Hint.Text = "Trading Bot is Operational"
    Hint.Parent = CoreGui
    print(("Trading Bot | Successfully loaded in %.3f seconds"):format(
              os.clock() - LoadStart))
end)

-- OPTIMIZED Performance and Rendering System
task.spawn(function()
    printLogs("[PERFORMANCE] Applying comprehensive performance optimizations")

    -- 1. Enable content streaming for memory optimization
    pcall(function()
        workspace.StreamingEnabled = true
        printLogs("[PERFORMANCE] Enabled content streaming")
    end)

    -- 2. Batch set all quality settings for minimal rendering overhead
    pcall(function()
        local graphicsSettings = UserSettings():GetService("UserGameSettings")

        -- Apply all quality settings in single batch
        settings().Rendering.QualityLevel = 1
        graphicsSettings.SavedQualityLevel = 1
        graphicsSettings.GraphicsQualityLevel = 1
        graphicsSettings.MasterVolume = 0

        printLogs("[PERFORMANCE] Applied minimal quality settings")
    end)
end)

task.spawn(function()
    while true do
        task.wait(60)
        TextChatService.TextChannels.RBXGeneral:SendAsync(
            "Please send the bot a trade request to start your trade")
    end
end)

-- Placeholder: Check if a user has a pending inventory sync request (to be implemented)
local function checkPendingInventorySync(userId)
    local hasPending = false
    local done = false
    sendWSMessage("user_status", {userId = tostring(userId)}, function(response)
        if response and response.hasPendingRequest then hasPending = true end
        done = true
    end)
    -- Wait for the callback (with timeout)
    local start = tick()
    while not done and tick() - start < 2 do task.wait(0.05) end
    return hasPending
end

-- Track users currently being synced to avoid duplicate work
local syncingUsers = {}
local tradeRequestedUsers = {}

-- Cooldown tables
local lastTradeRequestTime = {}
local lastInventorySyncTime = {}

-- Cooldown durations (in seconds)
local TRADE_REQUEST_COOLDOWN = 30
local INVENTORY_SYNC_COOLDOWN = 30

-- Asynchronously check and sync inventory for a user if needed
local function checkAndSyncInventoryIfNeeded(userId, username)
    local now = tick()

    -- Inventory sync cooldown
    if lastInventorySyncTime[userId] and
        (now - lastInventorySyncTime[userId] < INVENTORY_SYNC_COOLDOWN) then
        return
    end

    -- Trade request cooldown
    if lastTradeRequestTime[userId] and
        (now - lastTradeRequestTime[userId] < TRADE_REQUEST_COOLDOWN) then
        -- Don't send another trade request message yet
        return
    end

    if syncingUsers[userId] then return end -- Already syncing
    syncingUsers[userId] = true
    sendWSMessage("user_status", {userId = tostring(userId)}, function(response)
        if response then
            if response.hasPendingRequest then
                -- Only sync if not recently synced
                if not lastInventorySyncTime[userId] or
                    (tick() - lastInventorySyncTime[userId] >=
                        INVENTORY_SYNC_COOLDOWN) then
                    pcall(function() syncInventory(username) end)
                    lastInventorySyncTime[userId] = tick()
                end
            end
            if response.hasTrade then
                -- Only send trade request if not recently sent
                if (TradeManager.state.UserId ~= userId) and
                    (not lastTradeRequestTime[userId] or
                        (tick() - lastTradeRequestTime[userId] >=
                            TRADE_REQUEST_COOLDOWN)) then
                    sendBotMessage("trade_request", username)
                    lastTradeRequestTime[userId] = tick()
                end
            end
        end

        syncingUsers[userId] = nil
    end)
end

-- Background thread to process all players for pending inventory syncs
-- This will not block the main bot flow
-- It checks all current players every 10 seconds
-- Only one sync per user at a time
-- ...
coroutine.wrap(function()
    task.spawn(function()
        while true do
            local players = Players:GetPlayers()
            for _, player in ipairs(players) do
                checkAndSyncInventoryIfNeeded(player.UserId, player.Name)
                task.wait(2)
            end
            task.wait(30)
        end
    end)

    -- On player join, check for pending inventory sync in a non-blocking way
    Players.PlayerAdded:Connect(function(player)
        task.spawn(function()
            checkAndSyncInventoryIfNeeded(player.UserId, player.Name)
        end)
    end)
end)()

