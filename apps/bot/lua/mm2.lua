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

local AcceptRequest = Trade:WaitForChild("AcceptRequest")
local SendRequest = Trade:WaitForChild("SendRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
local CancelRequest = Trade:WaitForChild("CancelRequest")

-- Trade
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local UpdateTrade = Trade:WaitForChild("UpdateTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local StartTrade = Trade:WaitForChild("StartTrade")

-- UI Services
local LocalPlayer = Players.LocalPlayer

-- Environment Configuration
local GameSettings = settings()
local Stats = game:GetService("Stats")
--local GameStats = Stats()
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

-- declaring functions
local initiateTradeRequest
local sendWSMessage
local TradeManager

-- WebSocket Callbacks system
local WebSocketCallbacks = {}
-- WebSocket Configuration
local SocketConfig = {
    url = "ws://10.0.2.2:3000/bot",
    authToken = "r19238471234",
    ws = nil,
    isConnected = false,
    isAuthenticated = false,
    isReconnecting = false
}

-- Bot Configuration
local BotConfig = {
    -- Performance
    Performance = {
        MaxPing = 500,
        PingTimeout = 60
    },

    -- Trade Limits
    Limits = {
        -- Time limits
        TimeToInteract = 40, -- How long (seconds) a user has to add an item before the trade cancels
        MaxTradeDuration = 120, -- Maximum time (seconds) for a trade to complete
        TimeToAccept = 25, -- How long (seconds) a user has to accept the trade AFTER the bot adds and user items are verified

        -- Request limits
        MaxTradeAttempts = 2,
        NotFoundUserCooldown = 15,

        -- Item limits
        MaxQuantityPerItem = 189, -- Maximum number of an item the bot can hold at once

        FallbackTradeDuration = 120
    }
}

-- Performance Monitoring
local Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
local HighPing = 0

-- Prevent trade UI from resetting
LocalPlayer.PlayerGui.TradeGUI.ResetOnSpawn = false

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
        if currentTime - time > 10 then
            lastLogTime[hash] = nil
        end
    end
end

-- Bot identification settings
local BotIdentification = {
    -- Known bot IDs - will be populated dynamically from server responses
    knownBotIds = {},

    -- Add a new bot to the known bots list
    addBot = function(self, botIdToAdd)
        if not botIdToAdd or botIdToAdd == "" then
            return
        end

        -- Convert to string for consistent comparison
        botIdToAdd = tostring(botIdToAdd)

        -- Check if bot is already in the list
        for _, existingId in ipairs(self.knownBotIds) do
            if existingId == botIdToAdd then
                return -- Already in list
            end
        end

        -- Add to list
        table.insert(self.knownBotIds, botIdToAdd)
    end,

    -- Check if a player is a bot
    isBot = function(self, player)
        if not player then
            return false
        end

        -- Convert to string for consistent comparison
        local playerUserId = tostring(player.UserId)

        -- Check if the player ID matches any known bot IDs
        for _, knownBotId in ipairs(self.knownBotIds) do
            if playerUserId == knownBotId then
                return true
            end
        end

        -- Not found in our known bots list
        return false
    end
}

----------------------------------------------------------------------------------------------------
-- Chat Functions
----------------------------------------------------------------------------------------------------

local function emergencyShutdown(reason)
    DeclineTrade:FireServer()
    coroutine.wrap(function()
        printLogs("[SHUTDOWN] Emergency shutdown started" .. " | Reason: " .. "(" .. reason .. ")")
    end)()
    game:Shutdown()
end

local function sendChatMessage(message)
    TextChatService.TextChannels.RBXGeneral:SendAsync(message)
end
-- local function sendPersonalMessage(message, userId)
--     -- Add nil checks
--     if not message or not userId then
--         warn("[WARNING] sendPersonalMessage called with nil arguments")
--         return
--     end

--     local playerToSend = Players:GetPlayerByUserId(userId)
--     if playerToSend then
--         local username = (playerToSend.DisplayName and #playerToSend.DisplayName > 0 and playerToSend.DisplayName) or
--                              playerToSend.Name
--         sendChatMessage(("%s, %s"):format(username, message))
--     else
--         warn("[WARNING] Could not find player with userId:", userId)
--     end
-- end --

----------------------------------------------------------------------------------------------------
-- Inventory Management Functions
----------------------------------------------------------------------------------------------------

local function handleInventory(username, formattedInventory, availableQuantity)
    if not username then
        return false
    end

    -- Get the player by name

    -- Only two message types: bot inventory sync or user inventory set
    local messageType = username == botName and "sync_bot_inventory" or "set_user_inventory"

    local data = {}
    local success, userId = pcall(function()
        return Players:GetUserIdFromNameAsync(username)
    end)

    if not success then
        warn("[ERROR] Failed to get userId for:", username)
        return false
    end

    if username == botName then
        -- Bot inventory format - using dictionary
        data = {
            id = tostring(botId),
            name = botName,
            game = "MM2",
            inventory = formattedInventory,
            availableQuantity = availableQuantity -- Dictionary format
        }
    elseif username ~= TradeManager.state.Username then
        -- User inventory format - also using dictionary
        sendChatMessage(("H.i %s | your inventory import has been completed"):format(username:lower()))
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

local function syncInventory(playerName, availableQuantity)
    if not playerName then
        warn("[SYNC] Invalid username provided")
        return false
    end

    local success, inventory = pcall(function()
        return InventoryRemote:InvokeServer(playerName)
    end)

    if not success or not inventory then
        warn("[SYNC] Failed to get inventory for", playerName, "Error:", inventory)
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
        if category == "Weapons" and type(items) == "table" and items.Owned and items.item ~= "DefaultGun" and items.item ~= "DefaultKnife" then
            for item, quantity in pairs(items.Owned) do
                -- Dictionary format: key is the item's inGameName
                formattedInventory[item] = {
                    quantity = quantity
                }
            end
        end
    end

    -- Immediately call handler for this player
    return handleInventory(playerName, formattedInventory, availableQuantity)
end

--[[
local function withdrawAllItems(userId)
    if not userId then
        warn("[WITHDRAW] Invalid userId provided")
        return false
    end
    
    -- Get the bot's inventory
    local success, inventory = pcall(function()
        return InventoryRemote:InvokeServer(botName)
    end)
    
    if not success or not inventory then
        warn("[WITHDRAW] Failed to get bot inventory")
        return false
    end
    
    -- Get the target player
    local targetPlayer = Players:GetPlayerByUserId(tonumber(userId))
    if not targetPlayer then
        warn("[WITHDRAW] Target player not found in game")
        return false
    end
    
    -- Process inventory to get tradeable items
    local tradeableItems = {}
    
    -- Only include weapons category
    if inventory.Weapons and inventory.Weapons.Owned then
        for itemName, quantity in pairs(inventory.Weapons.Owned) do
            -- Skip DefaultGun and DefaultKnife
            if itemName ~= "DefaultGun" and itemName ~= "DefaultKnife" then
                table.insert(tradeableItems, {
                    name = itemName,
                    quantity = quantity,
                    category = "Weapons"
                })
            end
        end
    end
    
    -- If no items to trade, return
    if #tradeableItems == 0 then
        printLogs("[WITHDRAW] No tradeable items found in bot inventory")
        return false
    end
    
    -- Function to create trade batches (max 4 items per trade with max 189 quantity each)
    local function createTradeBatches(items)
        local batches = {}
        local currentBatch = {}
        local itemIndex = 1
        
        while itemIndex <= #items do
            -- Process current item
            local item = items[itemIndex]
            local remainingQuantity = item.quantity
            
            while remainingQuantity > 0 do
                -- Start a new batch if current one is full
                if #currentBatch >= 4 then
                    table.insert(batches, currentBatch)
                    currentBatch = {}
                end
                
                -- Determine quantity to add to this batch
                local batchQuantity = math.min(remainingQuantity, 189)
                
                -- Add to current batch
                table.insert(currentBatch, {
                    name = item.name,
                    quantity = batchQuantity,
                    category = item.category
                })
                
                -- Update remaining quantity
                remainingQuantity = remainingQuantity - batchQuantity
                
                -- If no more quantity, move to next item
                if remainingQuantity <= 0 then
                    break
                end
            end
            
            -- Move to next item
            itemIndex = itemIndex + 1
        end
        
        -- Add the last batch if not empty
        if #currentBatch > 0 then
            table.insert(batches, currentBatch)
        end
        
        return batches
    end
    
    -- Create trade batches
    local tradeBatches = createTradeBatches(tradeableItems)
    printLogs("[WITHDRAW] Created " .. #tradeBatches .. " trade batches for withdrawal")
    
    -- Set global variable to track current batch
    _G.CurrentWithdrawalBatch = 1
    _G.WithdrawalBatches = tradeBatches
    _G.WithdrawalUserId = userId
    _G.WithdrawalPlayer = targetPlayer
    
    -- Start the first trade
    printLogs("[WITHDRAW] Starting first withdrawal trade")
    processNextWithdrawalBatch()
    
    return true
end

-- Simple function to process the next withdrawal batch
function processNextWithdrawalBatch()
    -- Check if withdrawal is in progress
    if not _G.WithdrawalBatches or not _G.CurrentWithdrawalBatch then
        return
    end
    
    -- Check if all batches are processed
    if _G.CurrentWithdrawalBatch > #_G.WithdrawalBatches then
        printLogs("[WITHDRAW] All withdrawal trades completed")
        _G.WithdrawalBatches = nil
        _G.CurrentWithdrawalBatch = nil
        _G.WithdrawalUserId = nil
        _G.WithdrawalPlayer = nil
        return
    end
    
    -- Check if player is still in game
    if not _G.WithdrawalPlayer or not _G.WithdrawalPlayer.Parent then
        printLogs("[WITHDRAW] Target player left the game, stopping withdrawal")
        _G.WithdrawalBatches = nil
        _G.CurrentWithdrawalBatch = nil
        _G.WithdrawalUserId = nil
        _G.WithdrawalPlayer = nil
        return
    end
    
    -- Make sure we're not in active trade
    if TradeManager.state.Active then
        printLogs("[WITHDRAW] Already in active trade, will try again later")
        return
    end
    
    -- Get current batch
    local currentBatch = _G.WithdrawalBatches[_G.CurrentWithdrawalBatch]
    
    -- Create a trade details object
    local tradeDetails = {
        tradeId = "withdraw_" .. _G.WithdrawalUserId .. "_" .. _G.CurrentWithdrawalBatch,
        items = {
            -- Items to give to the user (from bot inventory)
            receiveItems = {},
            -- No items expected from user
            giveItems = {}
        }
    }
    
    -- Format the current batch into receiveItems structure
    for _, item in ipairs(currentBatch) do
        local category = item.category
        if not tradeDetails.items.receiveItems[category] then
            tradeDetails.items.receiveItems[category] = {}
        end
        tradeDetails.items.receiveItems[category][item.name] = item.quantity
    end
    
    -- Initialize trade
    if not TradeManager:initialize(tradeDetails, _G.WithdrawalUserId) then
        printLogs("[WITHDRAW] Failed to initialize trade for batch " .. _G.CurrentWithdrawalBatch)
        _G.CurrentWithdrawalBatch = _G.CurrentWithdrawalBatch + 1
        return processNextWithdrawalBatch()
    end
    
    -- Send trade request
    printLogs("[WITHDRAW] Sending trade request for batch " .. _G.CurrentWithdrawalBatch)
    SendRequest:InvokeServer(_G.WithdrawalPlayer)
end

-- Hook into trade completion to process next batch
local originalCompleteTrade = TradeManager.completeTrade
TradeManager.completeTrade = function(self)
    originalCompleteTrade(self)
    
    -- Check if we're in a withdrawal process
    if _G.WithdrawalBatches then
        _G.CurrentWithdrawalBatch = _G.CurrentWithdrawalBatch + 1
        task.delay(2, processNextWithdrawalBatch)
    end
end

-- Also hook into trade cancellation to continue with next batch
local originalCancelTrade = TradeManager.cancelTrade
TradeManager.cancelTrade = function(self, reason)
    originalCancelTrade(self, reason)
    
    -- Check if we're in a withdrawal process
    if _G.WithdrawalBatches then
        _G.CurrentWithdrawalBatch = _G.CurrentWithdrawalBatch + 1
        task.delay(2, processNextWithdrawalBatch)
    end
end
]]

local function setupItemDetails()
    -- Dictionary format for items
    local formattedItems = {}

    -- Get data from Database.Sync.Item (weapons)
    local success, itemData = pcall(function()
        local itemModule = ReplicatedStorage.Database.Sync.Item
        if itemModule:IsA("ModuleScript") then
            return require(itemModule)
        else
            return nil
        end
    end)

    if success and itemData then
        -- Process weapons data using dictionary format
        for itemInGameName, itemInfo in pairs(itemData) do
            if itemInfo.ItemType == "Knife" or itemInfo.ItemType == "Gun" then
                -- Dictionary format: key is the item's inGameName
                formattedItems[itemInGameName] = {
                    displayName = itemInfo.ItemName,
                    assetId = string.match(tostring(itemInfo.Image), "%d+$"),
                    rarity = itemInfo.Rarity == "Classic" and "VINTAGE" or itemInfo.Rarity:upper(),
                    type = itemInfo.ItemType,
                    year = tonumber(itemInfo.Year),
                    chroma = itemInfo.Chroma == true
                }
            end
        end
    else
        printLogs("[ERROR] Failed to get weapon data from Database.Sync.Item: " .. tostring(itemData))
    end

    -- Send the dictionary of items
    if next(formattedItems) then
        sendWSMessage("update_item_details", {
            items = formattedItems
        })
    else
        printLogs("[WARNING] No items found to sync")
    end
end

----------------------------------------------------------------------------------------------------
-- Trade Management Functions
----------------------------------------------------------------------------------------------------

-- Create a centralized trade manager
TradeManager = {
    timeouts = {},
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
        DeclinedTrades = {}, -- Track declined trades by userId

        -- Message tracking
        LastMessageSent = {
            time = nil, -- When the last message was sent
            content = nil, -- Content of the last message
            hash = nil -- Hash of the missing items (for comparison)
        },
        MessagesSent = 0,
        MaxMessages = 3
    },

    -- Core trade management methods
    initialize = function(self, tradeDetails, userId)
        if not tradeDetails or not userId then
            printLogs("[ERROR] Invalid trade initialization parameters")
            return false
        end

        -- Reset state first
        self:resetState()

        -- Set basic trade info
        self.state.Active = true
        self.state.StartTime = tick()
        self.state.TradeId = tradeDetails.tradeId
        self.state.UserId = tostring(userId)
        self.state.Username = Players:GetNameFromUserIdAsync(userId)
        self.state.TradeDetails = tradeDetails
        self.state.LastInteractionTime = tick()

        -- Set up trade timeout
        self:createTimeout("tradeTimeout", BotConfig.Limits.MaxTradeDuration, function()
            if self.state.Active and not self.state.Completed then
                printLogs("[TRADE] Trade timed out after " .. BotConfig.Limits.MaxTradeDuration .. " seconds")
                self:cancelTrade("Max Duration")
            end
        end)

        return true
    end,

    resetState = function(self)
        -- Cancel all timeouts first
        self:cancelAllTimeouts()

        -- Reset all state values
        for key, _ in pairs(self.state) do
            if type(self.state[key]) == "boolean" then
                self.state[key] = false
            elseif type(self.state[key]) == "table" then
                if key == "LastMessageSent" then
                    -- Reset LastMessageSent to empty values but keep the structure
                    self.state[key].time = nil
                    self.state[key].content = nil
                    self.state[key].hash = nil
                else
                    self.state[key] = {}
                end
            else
                self.state[key] = nil
            end
        end
        self.state.MessagesSent = 0
        self:createTimeout("checkLobbyAfterCancel", 3, function()
            self:initiateNextTradeFromLobby()
        end)
    end,

    updateTradeStatus = function(self, status)
        if not self.state.TradeId then
            printLogs("[ERROR] Cannot update trade status: No active trade ID")
            return false
        end

        local success = sendWSMessage("update_trade_status", {
            status = status,
            tradeId = self.state.TradeId,
            userId = self.state.UserId
        })

        if success then
            printLogs("[TRADE] Updated trade status to " .. status)
        else
            printLogs("[ERROR] Failed to update trade status")
        end

        return success
    end,

    -- Timeout management methods
    createTimeout = function(self, id, duration, callback)
        -- Cancel existing timeout with same ID if it exists
        self:cancelTimeout(id)

        -- Create new timeout
        local threadId = task.delay(duration, function()
            if self.timeouts[id] then -- Check if timeout still exists
                callback()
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
        if self.timeouts[id] and self.timeouts[id].threadId then
            -- Use pcall to safely attempt to cancel the thread
            pcall(function()
                task.cancel(self.timeouts[id].threadId)
            end)
            self.timeouts[id] = nil
        end
    end,

    cancelAllTimeouts = function(self)
        for id, timeout in pairs(self.timeouts) do
            if timeout and timeout.threadId then
                -- Use pcall to safely attempt to cancel the thread
                pcall(function()
                    task.cancel(timeout.threadId)
                end)
            end
        end
        table.clear(self.timeouts)
    end,

    timeoutExists = function(self, id)
        return self.timeouts[id] ~= nil
    end,

    timeoutRemaining = function(self, id)
        if not self.timeouts[id] then
            return 0
        end
        local elapsed = tick() - self.timeouts[id].startTime
        return math.max(0, self.timeouts[id].duration - elapsed)
    end,

    -- Trade flow control methods
    cancelTrade = function(self, reason)
        if self.state.Cancelling then
            return
        end
        self.state.Cancelling = true

        -- Log the cancellation
        printLogs("[TRADE] Cancelling trade: " .. (reason or "No reason provided"))

        -- Update trade status if we have a trade ID
        if self.state.TradeId and self.state.UserId  then
            DeclineTrade:FireServer()
            self:updateTradeStatus("CANCELLED")
            sendChatMessage(("H.i %s | your trade has been cancelled"):format(self.state.Username:lower()))
            self:resetState()
        end
    end,

    completeTrade = function(self)
        if not self.state.Active then
            return
        end

        printLogs("[TRADE] Completing trade with " .. self.state.UserId)
        self.state.Completed = true

        -- Update trade status
        self:updateTradeStatus("COMPLETED")

        -- Reset state after completion
        self:resetState()

    end,

    -- New method to initiate next trade from lobby
    initiateNextTradeFromLobby = function(self)
        if self.state.Active then
            printLogs("[TRADE] Cannot initiate lobby trade - already in active trade")
            return
        end

        for _, player in pairs(Players:GetPlayers()) do
            -- Skip self and bots
            if not (player.UserId == botId or BotIdentification:isBot(player)) then
                sendWSMessage("user_status", {
                    userId = tostring(player.UserId)
                }, function(tradeResponse)
                    if tradeResponse then
                        local hasTrade = tradeResponse.hasTrade or false
                        local hasInventoryRequest = tradeResponse.hasPendingRequest or false
                        local trade = tradeResponse.trade

                        if hasTrade and trade and player then
                            -- If we're not in an active trade, try to find the player and initiate
                            if not TradeManager.state.Active then
                                initiateTradeRequest(player, trade)
                            else
                                printLogs("[TRADE] Already in active trade, can't process new trade for: " .. tostring(player.Name))
                            end
                        end

                        if hasInventoryRequest then
                            syncInventory(player.Name)
                        end
                    end
                end)
            end
        end
    end
}

-- Check Players
local function checkPlayers(data)
    if data.Player1.Player == game.Players.LocalPlayer then
        return "Player1", "Player2"
    end
    if data.Player2.Player ~= game.Players.LocalPlayer then
        return
    end
    return "Player2", "Player1"
end

-- Create a generalized function to format and send item request messages
-- Can be used both at trade start and when validation fails
local function sendItemRequestMessage(playerName, itemsData, isInitialRequest)
    if not playerName then return end
    
    -- Get weapon data module (do this once to avoid repeated calls)
    local weaponData = {}
    local weaponSuccess, weaponModule = pcall(function()
        local module = ReplicatedStorage.Database.Sync.Item
        if module:IsA("ModuleScript") then
            return require(module)
        end
        return nil
    end)
    
    if weaponSuccess and weaponModule then
        weaponData = weaponModule
    end
    
    -- Format the items into a readable list
    local formattedItems = {}
    
    -- Handle different input formats:
    -- 1. If it's a table with category/items nested structure (initial request)
    -- 2. If it's an array of item objects (validation messages)
    
    if isInitialRequest then
        -- Format for initial trade request (nested category/items structure)
        for category, items in pairs(itemsData) do
            for itemName, quantity in pairs(items) do
                -- Try to get display name from game data
                local displayName = itemName
                if category == "Weapons" and weaponData[itemName] and weaponData[itemName].ItemName then
                    displayName = weaponData[itemName].ItemName
                end
                
                if quantity > 1 then
                    table.insert(formattedItems, displayName .. " x" .. quantity)
                else
                    table.insert(formattedItems, displayName)
                end
            end
        end
    else
        -- Format for validation failure (array of missing items)
        for _, item in ipairs(itemsData) do
            -- Try to get display name from game data if not already provided
            local displayName = item.name
            if weaponData[item.name] and weaponData[item.name].ItemName then
                displayName = weaponData[item.name].ItemName
            end
            
            if item.quantity > 1 then
                table.insert(formattedItems, displayName .. " x" .. item.quantity)
            else
                table.insert(formattedItems, displayName)
            end
        end
    end
    
    -- Create the items string
    local itemsString = #formattedItems > 0 and table.concat(formattedItems, ", ") or "None"
    
    -- Different message templates to avoid censorship
    local messages = {
        "H.i %s | Items needed: %s", 
        "T.o %s | Add: %s", 
        "%s | Missing items: %s",
        "H.ey %s | Need: %s", 
        "%s | Items needed: %s"
    }
    
    -- Select a random message format
    local randomMessage = messages[math.random(1, #messages)]
    local message = string.format(randomMessage, playerName:lower(), itemsString)
    
    -- Send the message
    sendChatMessage(message)
    
    return message
end

-- Verify traded Items
local function verifyTradeItems(expectedItems, actualItemsList)
    if not expectedItems or not actualItemsList then
        printLogs("[TRADE] Verification failed - missing item data")
        return false
    end

    printLogs("[TRADE] Verifying trade items")

    -- Convert actual items from array format to nested object format in a single pass
    local actualItems = {}
    local hasExtraItems = false
    
    -- Process the array format into the nested object format and check for extra items simultaneously
    for _, item in ipairs(actualItemsList) do
        local name = item[1]
        local quantity = item[2]
        local category = item[3]

        if not actualItems[category] then
            actualItems[category] = {}
        end

        actualItems[category][name] = quantity
        
        -- Check if this is an extra item directly during initial processing
        local isExpected = expectedItems[category] and expectedItems[category][name]
        if not isExpected then
            hasExtraItems = true
        elseif quantity > expectedItems[category][name] then
            hasExtraItems = true
        end
    end

    -- Process missing items in a single pass
    local missingItems = {}
    
    -- Only check expected items that should be in the trade
    for category, items in pairs(expectedItems) do
        for itemName, expectedQty in pairs(items) do
            local actualQty = (actualItems[category] and actualItems[category][itemName]) or 0
            
            -- We only care about missing or insufficient quantities
            if actualQty < expectedQty then
                table.insert(missingItems, {
                    name = itemName,
                    quantity = expectedQty - actualQty
                })
            end
        end
    end

    local isValid = #missingItems == 0 and not hasExtraItems

    if not isValid then
        TradeManager.state.ValidationPassed = false
        
        if #missingItems > 0 then
            printLogs("[TRADE] Verification failed with " .. #missingItems .. " missing items")
            -- Use generalized function for missing items
            sendItemRequestMessage(
                TradeManager.state.Username,
                missingItems,
                false -- This is a validation message (not initial request)
            )
        elseif hasExtraItems then
            printLogs("[TRADE] Verification failed - user added extra items not in trade")
            sendChatMessage(("H.i %s | Please only add the exact items requested in the trade."):format(TradeManager.state.Username:lower()))
        end
    else
        TradeManager.state.ValidationPassed = true
        printLogs("[TRADE] Verification passed - all items match exactly")
    end

    return isValid, missingItems
end


-- Function to initiate a trade request with a player
initiateTradeRequest = function(player, tradeDetails)
    -- Skip if already in an active trade
    if TradeManager.state.Active then
        printLogs("[TRADE] Cannot initiate trade - already in active trade")
        return false
    end
    -- Initialize trade with the player's trade details
    if TradeManager:initialize(tradeDetails, player.UserId) then
            -- Check if player is level 10 or above and prestige 1 or above
        if player:GetAttribute("Level") < 10  and player:GetAttribute("Prestige") == 0 then
            sendChatMessage(("H.i %s | Please level up to 10 unlock trade"):format(player.Name:lower()))
            TradeManager:cancelTrade("Player is less than level 10")
            return false
        end
        -- Send trade request
        printLogs("[TRADE] Sending trade request to " .. player.Name)
        BotConfig.Limits.lastTradeRequestAttempt = tick()
        BotConfig.Limits.currentTradeAttempt = 1
        TradeManager.state.TradeRequestSentTime = tick()
        sendChatMessage(("H.i %s | Please accept my trade request"):format(player.Name:lower()))
        SendRequest:InvokeServer(player)

        -- Set up timeout for trade request response
        TradeManager:createTimeout("tradeRequestTimeout", 10, function()
            -- If trade is not active yet and this was the most recent request
            if not TradeManager.state.Active and TradeManager.state.TradeRequestSentTime and
                (tick() - TradeManager.state.TradeRequestSentTime) >= 10 then
                -- Check if we should retry
                if BotConfig.Limits.currentTradeAttempt < BotConfig.Limits.MaxTradeAttempts then
                    printLogs("[TRADE] Trade request timed out, retrying (" .. BotConfig.Limits.currentTradeAttempt ..
                                  "/" .. BotConfig.Limits.MaxTradeAttempts .. ")")
                    BotConfig.Limits.currentTradeAttempt = BotConfig.Limits.currentTradeAttempt + 1

                    -- Cancel previous request if needed
                    CancelRequest:FireServer()

                    -- Wait a moment before retrying
                    TradeManager:createTimeout("retryTradeRequest", 5, function()
                        -- Send trade request again
                        TradeManager.state.TradeRequestSentTime = tick()
                        SendRequest:InvokeServer(player)
                    end)
                else
                    -- Max attempts reached
                    printLogs("[TRADE] Trade request failed after " .. BotConfig.Limits.MaxTradeAttempts .. " attempts")
                    CancelRequest:FireServer()

                    -- Mark trade as cancelled
                    if TradeManager.state.TradeId then
                        TradeManager:updateTradeStatus("CANCELLED")
                    end

                    -- Reset for next trade
                    BotConfig.Limits.lastTradeRequestAttempt = tick() -- Set cooldown
                    TradeManager.state.TradeRequestSentTime = nil
                    BotConfig.Limits.currentTradeAttempt = nil

                    -- Check lobby again after a delay
                    TradeManager:createTimeout("checkLobbyAfterFailure", 3, function()
                        TradeManager:initiateNextTradeFromLobby()
                    end)
                end
            end
        end)

        return true
    end

    return false
end

Players.PlayerAdded:Connect(function(player)
    if not player or not player.Name then
        warn("[ERROR] Invalid player in PlayerAdded event")
        return
    end

    -- Run in protected call to catch any errors
    pcall(function()
        -- Skip processing the bot itself
        if player.UserId == botId then
            printLogs("[PLAYER] Bot joined game")
            return
        end

        -- Wait for character to load
        if not player.Character then
            player.CharacterAdded:Wait()
        end
        sendWSMessage("user_status", {
            userId = tostring(player.UserId)
        }, function(tradeResponse)
            if tradeResponse then
                local hasTrade = tradeResponse.hasTrade or false
                local hasInventoryRequest = tradeResponse.hasPendingRequest or false
                local trade = tradeResponse.trade

                if hasTrade and trade and player then
                    -- If we're not in an active trade, try to find the player and initiate
                    if not TradeManager.state.Active then
                        initiateTradeRequest(player, trade)
                    else
                        printLogs("[TRADE] Already in active trade, can't process new trade for: " .. tostring(player.Name))
                    end
                end

                if hasInventoryRequest then
                    syncInventory(player.Name)
                end
            end
        end)
    end)
end)

----------------------------------------------------------------------------------------------------
-- Trade System
----------------------------------------------------------------------------------------------------

-- Trade Monitoring
task.spawn(function()
    while true do
        task.wait(1)
        if TradeManager.state.Active and not TradeManager.state.Cancelling then
            local currentTime = tick()
            -- Check overall trade duration (fallback)
            if TradeManager.state.StartTime and (currentTime - TradeManager.state.StartTime) >=
                BotConfig.Limits.FallbackTradeDuration then
                printLogs("[TRADE] Trade exceeded maximum duration")
                TradeManager:cancelTrade("Max Duration")
            end
        end
    end
end)

-- handles trade request sent
Trade.SendRequest.OnClientInvoke = function(player)
    local function handleTradeRequest()
        printLogs("[TRADE] Request from " .. player.Name .. " at " .. os.time())
        local userId = tostring(player.UserId)

        -- Check if we're already in a trade
        if TradeManager.state.Active then
            printLogs("[DEBUG] Rejecting trade - already in active trade")
            DeclineRequest:FireServer()
            sendChatMessage(("H.ey %s | already in a trade please wait"):format(player.Name:lower()))
            return
        end

        -- Clear any stale trade state
        TradeManager:resetState()

        -- Get user trade data with callback
        sendWSMessage("user_status", {
            userId = userId
        }, function(tradeResponse)
            if not tradeResponse then
                printLogs("[DEBUG] Failed to get trade data for user: " .. player.Name)
                DeclineRequest:FireServer()
                return
            end

            -- Validate that the user has a pending trade
            if not tradeResponse.hasTrade or not tradeResponse.trade then
                printLogs("[DEBUG] User has no pending trade: " .. player.Name)
                DeclineRequest:FireServer()
                sendChatMessage(("H.ey %s | you don't have a pending trade. Please visit bloxswaps.com to create one."):format(player.Name:lower()))
                return
            end

            printLogs("[VALIDATE] Trade request is valid for user: " .. player.Name)

            -- Initialize the trade with details from the user's pending trade
            TradeManager:initialize(tradeResponse.trade, userId)

            -- Accept the trade request after initialization
            AcceptRequest:FireServer()
        end)
    end

    local success, error = pcall(handleTradeRequest)
    if not success then
        printLogs("[ERROR] Trade request handler error: " .. tostring(error))
        DeclineRequest:FireServer()
    end

    return true
end

-- Start Trade
StartTrade.OnClientEvent:Connect(function(data)
    task.spawn(function()
        -- Add bot items
        for category, items in pairs(TradeManager.state.TradeDetails.items.receiveItems) do
            for itemName, quantity in pairs(items) do
                -- Add the item quantity times
                for i = 1, quantity do
                    OfferItem:FireServer(itemName, category)
                end
            end
        end
        TradeManager.state.BotItemsAdded = true

        -- Send initial message with required items using the generalized function
        sendItemRequestMessage(
            TradeManager.state.Username,
            TradeManager.state.TradeDetails.items.giveItems,
            true -- This is an initial request
        )

        -- Start the TimeToInteract timer after bot adds items
        TradeManager.state.LastInteractionTime = tick()

        -- Set up the interaction timeout check
        TradeManager:createTimeout("interactionTimeout", BotConfig.Limits.TimeToInteract, function()
            if TradeManager.state.Active and TradeManager.state.BotItemsAdded and
                not TradeManager.state.ValidationPassed then
                TradeManager:cancelTrade("Interaction Timeout")
            end
        end)
    end)
end)

-- Update Trade
UpdateTrade.OnClientEvent:Connect(function(data)
    local function handleTradeUpdate()
        local you, them = checkPlayers(data)

        if not you or not them then
            printLogs("[TRADE] Unable to determine players in trade update")
            return
        end

        local theirOffer = data[them].Offer
        if not TradeManager.state.BotItemsAdded then
            printLogs("[TRADE] Waiting for bot to finish adding items")
            return
        end

        -- Process user items directly here
        if theirOffer then
            local itemCount = 0
            local itemList = {}

            -- Clear previous items to avoid duplicates
            TradeManager.state.UserItemsAdded = {}

            for _, item in ipairs(theirOffer) do
                local name = item[1]
                local quantity = item[2]
                local category = item[3]

                table.insert(TradeManager.state.UserItemsAdded, {name, -- name
                quantity, -- quantity
                category -- category
                })

                itemCount = itemCount + 1
                table.insert(itemList, ("%dx %s"):format(quantity, name))
            end

            if itemCount > 0 then
                printLogs(("[TRADE] User added items (%d): %s"):format(itemCount, table.concat(itemList, ", ")))
            end
        end
        -- Reset interaction timer whenever user updates their offer
        TradeManager.state.LastInteractionTime = tick()
    end

    local success, error = pcall(handleTradeUpdate)
    if not success then
        printLogs("[ERROR] Update handler error: " .. tostring(error))
    end
end)

-- Update the AcceptTrade handler to handle trade completion only
AcceptTrade.OnClientEvent:Connect(function(complete)
    local function handleTradeAccept()
        verifyTradeItems(TradeManager.state.TradeDetails.items.giveItems, TradeManager.state.UserItemsAdded)
        
        sendWSMessage("get_trade_status", { 
            userId = TradeManager.state.UserId 
        }, function(response)
            if TradeManager.state.ValidationPassed and response and response.status == "IN_PROGRESS" then
                AcceptTrade:FireServer(PlayerTwoId)
            end
        end) -- Only handle completion here
        if complete then
            local thankYouMessages = {"H.i %s | Thanks you for using BloxSwaps!",
                                      "T.o %s | Thanks for using BloxSwaps!", "%s | Thanks for using BloxSwaps!",
                                      "H.ey %s | Thanks for using BloxSwaps!", "%s | Thanks for using BloxSwaps!"}
            local randomMessage = thankYouMessages[math.random(1, #thankYouMessages)]
            local message = string.format(randomMessage, TradeManager.state.Username:lower())
            sendChatMessage(message)
            printLogs("[TRADE] Trade completed with " .. TradeManager.state.UserId)
            task.wait(3)
            syncInventory(TradeManager.state.Username)
            syncInventory(botName)
            TradeManager:completeTrade()
        end
    end

    local success, error = pcall(handleTradeAccept)
    if not success then
        printLogs("[ERROR] Accept handler error: " .. tostring(error))
    end
end)

----------------------------------------------------------------------------------------------------
-- POST-TRADE FUNCTIONS
----------------------------------------------------------------------------------------------------
-- Trade Decline Handler
DeclineTrade.OnClientEvent:Connect(function()
    -- Only process if it's an active trade and we didn't initiate the decline
    if TradeManager.state.Active and not TradeManager.state.Cancelling then
        -- This means the user declined the trade, not the bot
        printLogs("[TRADE] User declined the trade")

        local userId = TradeManager.state.UserId

        -- Track declines for this user
        if userId then
            TradeManager.state.DeclinedTrades[userId] = (TradeManager.state.DeclinedTrades[userId] or 0) + 1

            -- Check if we should retry
            if TradeManager.state.DeclinedTrades[userId] < BotConfig.Limits.MaxTradeAttempts then
                printLogs("[TRADE] Trade declined, retrying (" .. TradeManager.state.DeclinedTrades[userId] .. 
                          "/" .. BotConfig.Limits.MaxTradeAttempts .. ")")
                
                -- Get the player based on user ID
                local player = Players:GetPlayerByUserId(tonumber(userId))
                
                -- Wait a moment before retrying
                TradeManager:createTimeout("retryTradeAfterDecline", 3, function()
                    if player and player.Parent then -- Make sure player is still in game
                        -- Attempt to start a new trade
                        printLogs("[TRADE] Sending retry trade after decline to " .. player.Name)
                        SendRequest:InvokeServer(player)
                        TradeManager.state.TradeRequestSentTime = tick()
                    else
                        printLogs("[TRADE] Player left before retry could be sent")
                        TradeManager:cancelTrade("Player Left")
                    end
                end)
            else
                -- Max attempts reached
                printLogs("[TRADE] Trade declined after max attempts: " .. userId .. " (" .. 
                          TradeManager.state.DeclinedTrades[userId] .. ")")

                -- Cancel trade with TradeManager
                TradeManager:cancelTrade("User Declined Multiple Times")

                -- Mark trade as cancelled
                if TradeManager.state.TradeId then
                    TradeManager:updateTradeStatus("CANCELLED")
                end

                -- Clear decline count for this user after some time
                TradeManager:createTimeout("clearDeclineCount_" .. userId, 300, function()
                    TradeManager.state.DeclinedTrades[userId] = nil
                end)

                -- Reset attempt counter and set cooldown
                BotConfig.Limits.lastTradeRequestAttempt = tick()
                BotConfig.Limits.currentTradeAttempt = nil
                
                -- Check lobby again after a delay
                TradeManager:createTimeout("checkLobbyAfterFailure", 3, function()
                    TradeManager:initiateNextTradeFromLobby()
                end)
            end
        else
            -- No userId, cannot track declines properly, just reset
            printLogs("[TRADE] User declined but no userId found. Resetting state.")
            TradeManager:resetState()
        end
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
            local userId = TradeManager.state.UserId

            -- Track request declines if we have a user ID
            if userId then
                TradeManager.state.DeclinedTrades[userId] = (TradeManager.state.DeclinedTrades[userId] or 0) + 1

                -- Check if we should retry
                if BotConfig.Limits.currentTradeAttempt and BotConfig.Limits.currentTradeAttempt <
                    BotConfig.Limits.MaxTradeAttempts then
                    printLogs("[TRADE] Trade request declined, retrying (" .. BotConfig.Limits.currentTradeAttempt ..
                                  "/" .. BotConfig.Limits.MaxTradeAttempts .. ")")
                    BotConfig.Limits.currentTradeAttempt = BotConfig.Limits.currentTradeAttempt + 1

                    -- Get the player based on user ID
                    local player = Players:GetPlayerByUserId(tonumber(userId))

                    -- Wait a moment before retrying
                    TradeManager:createTimeout("retryTradeRequest", 3, function()
                        if player and player.Parent then -- Make sure player is still in game
                            -- Send trade request again
                            printLogs("[TRADE] Sending retry trade request to " .. player.Name)
                            TradeManager.state.TradeRequestSentTime = tick()
                            SendRequest:InvokeServer(player)
                        else
                            printLogs("[TRADE] Player left before retry could be sent")
                            TradeManager:cancelTrade("Player Left")
                        end
                    end)
                else
                    -- Max attempts reached
                    printLogs("[TRADE] Trade request declined after max attempts")

                    -- Mark trade as cancelled
                    if TradeManager.state.TradeId then
                        TradeManager:updateTradeStatus("CANCELLED")
                    end

                    -- Reset for next trade
                    BotConfig.Limits.lastTradeRequestAttempt = tick() -- Set cooldown
                    BotConfig.Limits.currentTradeAttempt = nil
                    TradeManager:resetState()

                    -- Check lobby again after a delay
                    TradeManager:createTimeout("checkLobbyAfterFailure", 3, function()
                        TradeManager:initiateNextTradeFromLobby()
                    end)
                end
            else
                printLogs("[TRADE] Trade request declined but no userId available")
                TradeManager:resetState()
            end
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
    get_item_details = function(msgData)
        setupItemDetails()
    end,

    update_bot_inventory = function(msgData)
        local availableQuantity = msgData.availableQuantity or false
        syncInventory(botName, availableQuantity)
    end,

    withdraw_all_items = function(msgData)
        withdrawAllItems(msgData.userId)
    end
}

-- Function to process WebSocket messages
local function handleWebSocketMessage(msg)
    local success, msgData = pcall(function()
        return HttpService:JSONDecode(msg)
    end)
    if not success then
        printLogs("[WS] Failed to decode message: " .. tostring(msg))
        return
    end

    -- Check if this is a callback response (has messageId)
    if msgData.messageId and WebSocketCallbacks[msgData.messageId] then
        local callback = WebSocketCallbacks[msgData.messageId]
        WebSocketCallbacks[msgData.messageId] = nil -- Remove callback after use
        
        -- Call the callback with the response data
        if callback then
            callback(msgData)
        end
        return
    end

    -- Get message type for non-callback messages
    local msgType = msgData.type
    if not msgType then
        printLogs("[WS] Received message with no type or messageId")
        return
    end

    -- Call appropriate handler for the message type
    if WebSocketHandlers[msgType] then
        return WebSocketHandlers[msgType](msgData)
    end
end

task.spawn(function()
    local function connectWebSocket()
        -- Close existing connection if any
        if SocketConfig.ws then
            pcall(function()
                SocketConfig.ws:Close()
            end)
            SocketConfig.ws = nil
        end

        -- Reset connection states
        SocketConfig.isConnected = false
        SocketConfig.isAuthenticated = false

        -- Create new connection
        local success, ws = pcall(function()
            return WebSocket.connect(SocketConfig.url)
        end)

        if not success or not ws then
            print("[WS] Failed to connect, retrying in 10 seconds")
            task.delay(10, connectWebSocket)
            return
        end

        -- Set connection state
        SocketConfig.isConnected = true
        SocketConfig.ws = ws

        -- Set up message handler
        ws.OnMessage:Connect(function(msg)
            handleWebSocketMessage(msg)
        end)

        -- Set up close handler
        ws.OnClose:Connect(function()
            SocketConfig.isConnected = false
            SocketConfig.isAuthenticated = false

            -- Reconnect after delay
            task.delay(10, connectWebSocket)
        end)

        -- Send authentication with callback
        task.wait(1)
        sendWSMessage("set_bot", {
            id = tostring(botId),
            authToken = SocketConfig.authToken
        }, function(response)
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
            else
                print("[WS] Authentication failed")
            end
        end)
    end

    connectWebSocket()
end)

-- Send WebSocket message function with optional callback
sendWSMessage = function(messageType, data, callback)
    -- Check connection status
    if not SocketConfig.isConnected or not SocketConfig.ws then
        return false, {
            message = "Not connected"
        }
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

    -- Send the message and return the result
    local success = pcall(function()
        SocketConfig.ws:Send(HttpService:JSONEncode(data))
    end)

    if not success and messageId then
        -- Remove callback if send failed
        WebSocketCallbacks[messageId] = nil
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
                printLogs("PING_TOO_HIGH")
                warn("[UPTIME] High ping detected - " .. "Ping" .. " (" .. Ping .. "ms" .. ")")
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
    UpdateServerSetting:FireServer("LobbyMode", true)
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
            for j = i, endIndex do
                optimizeInstance(instances[j])
            end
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
            if ins:IsA("PostEffect") then
                ins.Enabled = false
            end
        end
    end)

    -- Monitor new instances
    workspace.DescendantAdded:Connect(optimizeInstance)
end)

-- Status indicator (non-blocking)
task.spawn(function()
    local Hint = Instance.new("Hint")
    Hint.Text = "Trading Bot is Operational"
    Hint.Parent = CoreGui
    print(("Trading Bot | Successfully loaded in %.3f seconds"):format(os.clock() - LoadStart))
end)
