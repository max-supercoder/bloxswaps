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

--Trade
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local UpdateTrade = Trade:WaitForChild("UpdateTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local StartTrade = Trade:WaitForChild("StartTrade")


-- UI Services
local LocalPlayer = Players.LocalPlayer
local CoreGui = game:GetService("CoreGui")

-- Environment Configuration
local GameSettings = settings()
local GameStats = Stats()
local Camera = workspace.CurrentCamera
local Lighting = game:GetService("Lighting")

-- Network Remotes
local UpdateServerSetting = ReplicatedStorage.Remotes.Extras.ChangeServerSetting
local InventoryDataChanged = ReplicatedStorage.Remotes.Inventory.InventoryDataChanged


-- UI Hierarchy References
local ReceivingRequest = LocalPlayer.PlayerGui:WaitForChild("MainGUI")
    :WaitForChild("Game"):WaitForChild("Leaderboard")
    :WaitForChild("Container"):WaitForChild("TradeRequest")
    :WaitForChild("ReceivingRequest")

-- Input Simulation
local VirtualUser = game:GetService("VirtualUser")  -- For anti-idle functionality


-- Bot
local botName = LocalPlayer.Name
local botId = LocalPlayer.UserId
local PlayerTwoId = 285646582

-- declaring functions
local checkLobbyPlayers
local initiateTradeRequest
local checkPlayerStatus
local sendWSMessage

-- WebSocket Configuration
local SocketConfig = {
    url = "ws://10.0.2.2:3000/bot",
    authToken = "r19238471234",
    ws = nil,
    isConnected = false,
    isAuthenticated = false,
    isReconnecting = false
}
local BotConfig = {
    -- Performance
    Performance = {
        MaxPing = 500,
        PingTimeout = 60
    },
    
    -- Trade Limits
    Limits = {
        -- Time limits
        TimeToInteract = 40,     -- How long (seconds) a user has to add an item before the trade cancels
        MaxTradeDuration = 120,   -- Maximum time (seconds) for a trade to complete 
        TimeToAccept = 25,       -- How long (seconds) a user has to accept the trade AFTER the bot adds and user items are verified
        
        -- Request limits
        MaxTradeAttempts = 2,
        NotFoundUserCooldown = 15,
        
        -- Item limits
        MaxQuantityPerItem = 189, -- Maximum number of an item the bot can hold at once

        FallbackTradeDuration = 120
    }
}


-- Performance Monitoring
local Ping = math.round(GameStats.PerformanceStats.Ping:GetValue())
local HighPing = 0

-- Prevent trade UI from resetting
LocalPlayer.PlayerGui.TradeGUI.ResetOnSpawn = false


local lastLogTime = {}
local printLogs = function(message)
    -- Always print to console first
    print(message)
    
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
            timestamp = os.time()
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
        if not botIdToAdd or botIdToAdd == "" then return end
        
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
        if not player then return false end
        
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
-- Inventory Management Endpoints
----------------------------------------------------------------------------------------------------
-- Handle inventory syncing
local function handleInventory(username, formattedInventory)
    if not username then return false end
    
    -- Get the player by name
    local player = Players:FindFirstChild(username)
    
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
            inventory = formattedInventory -- Dictionary format
        }
    else
        -- User inventory format - also using dictionary
        data = {
            userId = tostring(userId),
            inventory = formattedInventory -- Dictionary format
        }
    end
    -- Send the inventory data
    local sendSuccess = sendWSMessage(messageType, data)
    return sendSuccess
end

----------------------------------------------------------------------------------------------------
-- Blacklist Management Endpoints
----------------------------------------------------------------------------------------------------

-- Chat Functions
local function emergencyShutdown(reason)
	DeclineTrade:FireServer()
	coroutine.wrap(function()
		printLogs("[SHUTDOWN] Emergency shutdown started" .. " | Reason: " .. "(" .. reason .. ")")
	end)()
	--game:Shutdown()
end

local function chatMessage(message)
    --task.wait(2.5) -- Simple 2.5 second cooldown
    TextChatService.TextChannels.RBXGeneral:SendAsync(message)
end

local function sendPersonalMessage(message, userId)
    -- Add nil checks
    if not message or not userId then
        warn("[WARNING] sendPersonalMessage called with nil arguments")
        return
    end

    local playerToSend = Players:GetPlayerByUserId(userId)
    if playerToSend then
        local username = (playerToSend.DisplayName and #playerToSend.DisplayName > 0 and playerToSend.DisplayName) or playerToSend.Name
        chatMessage(("%s, %s"):format(username, message))
    else
        warn("[WARNING] Could not find player with userId:", userId)
    end
end

----------------------------------------------------------------------------------------------------
-- Inventory Management Functions
----------------------------------------------------------------------------------------------------

local function syncInventory(playerName)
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
        if category == "Weapons" and 
           type(items) == "table" and 
           items.Owned then
            
            for item, quantity in pairs(items.Owned) do
                -- Dictionary format: key is the item's inGameName
                formattedInventory[item] = {
                    category = "WEAPON",
                    quantity = quantity
                }
            end
        end
    end
    
    -- Immediately call handler for this player
    return handleInventory(playerName, formattedInventory)
end


-- Setup Item Sync with dictionary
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
                    assetId = tostring(itemInfo.ItemID),
                    category = "WEAPON",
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
        sendWSMessage("update_item_details", {items = formattedItems})
    else
        printLogs("[WARNING] No items found to sync")
    end
end

----------------------------------------------------------------------------------------------------
-- Trade Management Functions
----------------------------------------------------------------------------------------------------

-- Create a centralized trade manager
local TradeManager = {
    timeouts = {},
    state = {
        -- Core trade state
        Active = false,        -- Whether a trade is currently active
        Completed = false,     -- Whether the current trade has completed successfully
        Cancelling = false,    -- Whether the trade is in the process of being cancelled
        
        -- Trade identification
        TradeId = nil,         -- ID of the current trade
        UserId = nil,          -- ID of the user we're trading with
        Username = nil,        -- Username of the user we're trading with
        TradeDetails = nil,    -- Details of the trade (items to give/receive)
        
        -- Trade progress tracking
        StartTime = nil,       -- When the trade started
        LastInteractionTime = nil, -- Last time the user interacted with the trade
        BotItemsAdded = false, -- Whether the bot has added its items
        UserItemsAdded = {},   -- Items the user has added
        
        -- Validation state
        ValidationPassed = false, -- Whether the trade has passed validation
        
        -- Request tracking
        TradeRequestSentTime = nil, -- When the last trade request was sent
        DeclinedTrades = {},    -- Track declined trades by userId
        
        -- Message tracking
        LastMessageSent = {
            time = nil,        -- When the last message was sent
            content = nil,     -- Content of the last message
            hash = nil         -- Hash of the missing items (for comparison)
        }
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

        printLogs("[TRADE] Initialized trade with " .. self.state.Username)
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
            if self.timeouts[id] then  -- Check if timeout still exists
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
        if not self.timeouts[id] then return 0 end
        local elapsed = tick() - self.timeouts[id].startTime
        return math.max(0, self.timeouts[id].duration - elapsed)
    end,
    
    -- Trade flow control methods
    cancelTrade = function(self, reason)
        if self.state.Cancelling then return end
        self.state.Cancelling = true
        
        -- Log the cancellation
        printLogs("[TRADE] Cancelling trade: " .. (reason or "No reason provided"))
        
        -- Update trade status if we have a trade ID
        if self.state.TradeId then
            self:updateTradeStatus("CANCELLED")
        end
        
        -- Send message to user if available
        if self.state.UserId then
            sendPersonalMessage("Trade cancelled: " .. reason, self.state.UserId)
        end
        
        -- Decline the trade
        DeclineTrade:FireServer()
        
        -- Reset state
        self:resetState()
        
        -- Check lobby for players with pending trades instead of initiating next trade
        self:createTimeout("checkLobbyAfterCancel", 3, function()
            self:initiateNextTradeFromLobby()
        end)
    end,
    
    completeTrade = function(self)
        if not self.state.Active then return end
        
        printLogs("[TRADE] Completing trade with " .. self.state.UserId)
        self.state.Completed = true
        
        -- Update trade status
        self:updateTradeStatus("COMPLETED")
        
        -- Reset state after completion
        self:resetState()
        
        -- Check lobby for players with pending trades instead of initiating next trade
        self:createTimeout("checkLobbyAfterComplete", 3, function()
            self:initiateNextTradeFromLobby()
        end)
    end,
    
    -- New method to initiate next trade from lobby
    initiateNextTradeFromLobby = function(self)
        if self.state.Active then
            printLogs("[TRADE] Cannot initiate lobby trade - already in active trade")
            return
        end
                
        for _, player in pairs(Players:GetPlayers()) do
            -- Skip self and bots
            if player.UserId == botId or BotIdentification:isBot(player) then
            else
                -- Check if player has a valid trade status
                local _,tradeDetails = sendWSMessage("get_user_trade", { userId = tostring(player.UserId) })
                
                -- If they have a pending trade, process it
                if tradeDetails then
                    -- Use the shared function to initiate the trade request
                    if initiateTradeRequest(player, tradeDetails) then
                        -- Return after sending trade request to the first valid player
                        return
                    end
                end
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

-- Verify traded Items
local function verifyTradeItems(expectedItems, actualItemsList)
    if not expectedItems or not actualItemsList then
        printLogs("[TRADE] Verification failed - missing item data")
        return false, { message = "Missing item data" }
    end
    
    printLogs("[TRADE] Verifying trade items")
    
    -- Convert actual items from array format to nested object format
    local actualItems = {
        Weapons = {}
    }
    
    -- Process the array format into the nested object format
    for _, item in ipairs(actualItemsList) do
        local name = item[1]
        local quantity = item[2]
        local category = item[3]
        
        if not actualItems[category] then
            actualItems[category] = {}
        end
        
        actualItems[category][name] = quantity
    end
    
    printLogs("[TRADE] Actual processed: " .. HttpService:JSONEncode(actualItems))
    
    local missingItems = {}
    local tradeTypes = {"Weapons"}
    
    -- Get item data from modules
    local weaponData = {}
    
    -- Get weapon data
    local weaponSuccess, weaponModule = pcall(function()
        local module = ReplicatedStorage.Database.Sync.Item
        if module:IsA("ModuleScript") then
            return require(module)
        end
        return nil
    end)
    
    if weaponSuccess and weaponModule then
        weaponData = weaponModule
    else
        printLogs("[TRADE] Warning: Could not load weapon data module")
    end
    
    -- Now compare in the same format
    -- Check if all expected items are present with correct quantities
    for _, itemType in pairs(tradeTypes) do
        if expectedItems[itemType] then
            for itemName, expectedQty in pairs(expectedItems[itemType]) do
                local actualQty = 0
                
                -- Find the item in the actual offer
                if actualItems[itemType] and actualItems[itemType][itemName] then
                    actualQty = actualItems[itemType][itemName]
                end
                
                -- We only care about missing or insufficient quantities
                if actualQty < expectedQty then
                    -- Get display name from game data if available
                    local displayName = itemName
                    
                    -- Try to get item data from the appropriate module
                    if itemType == "Weapons" and weaponData[itemName] and weaponData[itemName].ItemName then
                        displayName = weaponData[itemName].ItemName
                    end
                    
                    local missingQty = expectedQty - actualQty
                    table.insert(missingItems, {
                        name = itemName,
                        displayName = displayName,
                        quantity = missingQty
                    })
                end
            end
        end
    end
    
    local isValid = #missingItems == 0
    if not isValid then
        printLogs("[TRADE] Verification failed with " .. #missingItems .. " missing items")
    else
        printLogs("[TRADE] Verification passed - all items match")
    end
    
    return isValid, missingItems
end

-- Create a simple message for missing items
local function createMissingItemsMessage(missingItems)
    if #missingItems == 0 then
        return "Trade verification passed"
    end
    
    local message = "Please add: "
    local itemMessages = {}
    
    for _, item in ipairs(missingItems) do
        table.insert(itemMessages, item.quantity .. "x " .. item.displayName)
    end
    
    return message .. table.concat(itemMessages, ", ")
end


-- Function to initiate a trade request with a player
initiateTradeRequest = function(player, tradeDetails)
    -- Skip if already in an active trade
    if TradeManager.state.Active then
        printLogs("[TRADE] Cannot initiate trade - already in active trade")
        return false
    end
    
    printLogs("[TRADE] Initiating trade with player: " .. player.Name)
    
    -- Initialize trade with the player's trade details
    if TradeManager:initialize(tradeDetails, player.UserId) then
        -- Send trade request
        printLogs("[TRADE] Sending trade request to " .. player.Name)
        BotConfig.Limits.lastTradeRequestAttempt = tick()
        BotConfig.Limits.currentTradeAttempt = 1
        TradeManager.state.TradeRequestSentTime = tick()
        
        SendRequest:InvokeServer(player)
        
        -- Set up timeout for trade request response
        TradeManager:createTimeout("tradeRequestTimeout", 10, function()
            -- If trade is not active yet and this was the most recent request
            if not TradeManager.state.Active and 
               TradeManager.state.TradeRequestSentTime and 
               (tick() - TradeManager.state.TradeRequestSentTime) >= 10 then
                
                -- Check if we should retry
                if BotConfig.Limits.currentTradeAttempt < BotConfig.Limits.MaxTradeAttempts then
                    printLogs("[TRADE] Trade request timed out, retrying (" .. BotConfig.Limits.currentTradeAttempt .. "/" .. BotConfig.Limits.MaxTradeAttempts .. ")")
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
                        sendWSMessage("update_trade_status", {
                            status = "CANCELLED",
                            tradeId = TradeManager.state.TradeId,
                            userId = TradeManager.state.UserId,
                            reason = "Request not accepted after multiple attempts"
                        })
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
        sendWSMessage("has_inventory_request", { userId = tostring(player.UserId) })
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
            if TradeManager.state.StartTime and 
               (currentTime - TradeManager.state.StartTime) >= BotConfig.Limits.FallbackTradeDuration then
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
            sendPersonalMessage("Already trading", player.UserId)
            return
        end

        -- Clear any stale trade state
        TradeManager:resetState()

        -- Get user trade data
        local success, tradeResponse = sendWSMessage("get_user_trade", {
            userId = userId
        })
        
        if not success or not tradeResponse then
            printLogs("[DEBUG] Failed to get trade data for user: " .. player.Name)
            DeclineRequest:FireServer()
            return
        end

        -- Validate that the user has a pending trade
        if not tradeResponse.hasTrade or not tradeResponse.trade then
            printLogs("[DEBUG] User has no pending trade: " .. player.Name)
            DeclineRequest:FireServer()
            sendPersonalMessage("You don't have a pending trade. Please visit bloxswaps.com to create one.", player.UserId)
            return
        end

        printLogs("[VALIDATE] Trade request is valid for user: " .. player.Name)
        
        -- Initialize the trade with details from the user's pending trade
        TradeManager:initialize(tradeResponse.trade, userId)
        
        -- Accept the trade request after initialization
        AcceptRequest:FireServer()
        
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
    printLogs("[TRADE] Trade started")

    task.spawn(function()
        -- Add bot items
        for category, items in pairs(TradeManager.state.TradeDetails.items.GIVE) do
            for itemName, quantity in pairs(items) do
                -- Add the item quantity times
                for i = 1, quantity do
                    OfferItem:FireServer(itemName, category)
                end
            end
        end
        TradeManager.state.BotItemsAdded = true
        
        -- Start the TimeToInteract timer after bot adds items
        TradeManager.state.LastInteractionTime = tick()
        
        -- Set up the interaction timeout check
        TradeManager:createTimeout("interactionTimeout", BotConfig.Limits.TimeToInteract, function()
            if TradeManager.state.Active and 
               TradeManager.state.BotItemsAdded and 
               not TradeManager.state.ValidationPassed then
                printLogs("[TRADE] User did not add correct items in time")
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

        printLogs("[TRADE] Processing user offer update")
        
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
                
                table.insert(TradeManager.state.UserItemsAdded, {
                    name,      -- name
                    quantity,  -- quantity
                    category   -- category
                })
                
                itemCount = itemCount + 1
                table.insert(itemList, ("%dx %s"):format(quantity, name))
            end
            
            if itemCount > 0 then
                printLogs(("[TRADE] User added items (%d): %s"):format(itemCount, table.concat(itemList, ", ")))
            else
                printLogs("[TRADE] User removed all items")
            end
        end
        
        -- Reset interaction timer whenever user updates their offer
        TradeManager.state.LastInteractionTime = tick()
        
        -- Verify trade items
        local isValid, missingItems = verifyTradeItems(TradeManager.state.TradeDetails.items.RECEIVE, theirOffer)
        
        if not isValid then
            -- Handle invalid trade
            printLogs("[TRADE] Trade verification failed: " .. HttpService:JSONEncode(missingItems))
            
            -- Create a hash of the missing items to compare with previous message
            local missingItemsHash = ""
            for _, item in ipairs(missingItems) do
                missingItemsHash = missingItemsHash .. item.name .. item.quantity
            end
            
            -- Format the user-friendly message
            local message = createMissingItemsMessage(missingItems)
            
            -- Only send message if:
            -- 1. We haven't sent a message before, or
            -- 2. The missing items have changed, or
            -- 3. It's been at least 10 seconds since the last message
            local currentTime = tick()
            local shouldSendMessage = 
                not TradeManager.state.LastMessageSent.time or
                TradeManager.state.LastMessageSent.hash ~= missingItemsHash or
                (currentTime - TradeManager.state.LastMessageSent.time) > 10
                
            if shouldSendMessage then
                sendPersonalMessage(message, TradeManager.state.UserId)
                
                -- Update last message sent
                TradeManager.state.LastMessageSent.time = currentTime
                TradeManager.state.LastMessageSent.content = message
                TradeManager.state.LastMessageSent.hash = missingItemsHash
            end
            
            -- Reset validation status
            TradeManager.state.ValidationPassed = false
            
            -- Cancel any existing accept timer
            TradeManager:cancelTimeout("acceptTimeout")
            
        else
            -- Handle valid trade
            printLogs("[TRADE] Trade verification passed")
            
            -- Set validation passed time if this is the first time passing validation
            if not TradeManager.state.ValidationPassed then
                TradeManager.state.ValidationPassed = true
                
                -- Send a success message to the user (only once)
                sendPersonalMessage("Items verified! Please accept the trade.", TradeManager.state.UserId)
                
                -- Set up the TimeToAccept timer
                TradeManager:createTimeout("acceptTimeout", BotConfig.Limits.TimeToAccept, function()
                    if TradeManager.state.Active and 
                       TradeManager.state.ValidationPassed and 
                       not TradeManager.state.Completed then
                        printLogs("[TRADE] User did not accept trade in time")
                        TradeManager:cancelTrade("Accept Timeout")
                    end
                end)
            end
            
            AcceptTrade:FireServer(PlayerTwoId)
        end

        -- Check if player left
        if not Players:GetPlayerByUserId(TradeManager.state.UserId) then
            printLogs("[TRADE] User left during trade process")
            TradeManager:cancelTrade("User Left")
        end
    end

    local success, error = pcall(handleTradeUpdate)
    if not success then
        printLogs("[ERROR] Update handler error: " .. tostring(error))
    end
end)

-- Update the AcceptTrade handler to check the lobby after trade completion
AcceptTrade.OnClientEvent:Connect(function(complete)
    printLogs("[TRADE] Trade accepted", complete)

    local function handleTradeAccept()
        if not TradeManager.state.Active then
            printLogs("[TRADE] Trade not active during accept event")
            return
        end
        
        if complete then
            printLogs("[TRADE] Trade completed with " .. TradeManager.state.UserId)
            -- Keep the kick function since it's used to kick the player after trade completion
            TradeManager:completeTrade()
            
            -- Check lobby after a brief delay to see if there are more players with trades
            task.delay(5, function()
                TradeManager:initiateNextTradeFromLobby()
            end)
        else
            printLogs("[TRADE] Verifying final trade state before accepting")
            -- This is where the final verification would happen if needed
        end
    end

    local success, error = pcall(handleTradeAccept)
    if not success then
        printLogs("[ERROR] Accept handler error: " .. tostring(error))
        sendPersonalMessage("Error: Try again later", TradeManager.state.UserId)
    end
end)


----------------------------------------------------------------------------------------------------
-- POST-TRADE FUNCTIONS
----------------------------------------------------------------------------------------------------

-- Inventory Data Changed Handler
InventoryDataChanged.Event:Connect(function()
    printLogs("[DEBUG] Inventory data changed, syncing inventory")
    syncInventory(botName)
end)


-- Trade Decline Handler
DeclineTrade.OnClientEvent:Connect(function()
    printLogs("[DEBUG] Trade declined")
    
    if TradeManager.state.Active then
        local userId = TradeManager.state.UserId
        
        -- Track declines for this user
        if userId then
            TradeManager.state.DeclinedTrades[userId] = (TradeManager.state.DeclinedTrades[userId] or 0) + 1
            
            -- If user has declined twice, cancel the trade
            if TradeManager.state.DeclinedTrades[userId] >= 2 then
                printLogs("[TRADE] User declined trade multiple times: " .. userId)
                
                -- Cancel trade with TradeManager
                TradeManager:cancelTrade("Max Attempts")
                
                -- Clear decline count for this user after some time
                TradeManager:createTimeout("clearDeclineCount_" .. userId, 300, function()
                    TradeManager.state.DeclinedTrades[userId] = nil
                end)
                
                -- Reset attempt counter and set cooldown
                BotConfig.Limits.lastTradeRequestAttempt = tick()
                BotConfig.Limits.currentTradeAttempt = nil
                return
            end
        end
        
        -- Check max attempts
        if BotConfig.Limits.currentTradeAttempt and 
           BotConfig.Limits.currentTradeAttempt >= BotConfig.Limits.MaxTradeAttempts then
            
            printLogs("[TRADE] Trade declined after " .. BotConfig.Limits.MaxTradeAttempts .. " attempts")
            
            -- Cancel trade with TradeManager
            TradeManager:cancelTrade("Max Attempts")
            
            -- Reset attempt counter and set cooldown
            BotConfig.Limits.lastTradeRequestAttempt = tick()
            BotConfig.Limits.currentTradeAttempt = nil
        end
        
        TradeManager:resetState()
    end
end)

----------------------------------------------------------------------------------------------------
-- WEBSOCKET FUNCTIONS
----------------------------------------------------------------------------------------------------
-- WebSocket message handlers
local WebSocketHandlers = {
    -- Handle authentication response
    bot_registration = function(msgData)
        if msgData.success then
            SocketConfig.isAuthenticated = true
            -- Always add our own ID to the bot list
            BotIdentification:addBot(botId)
            
            -- Check if server provided a list of active bots
            if msgData.activeBots and type(msgData.activeBots) == "table" then
                for _, botIdFromServer in ipairs(msgData.activeBots) do
                    BotIdentification:addBot(botIdFromServer)
                end
            end
            task.spawn(function ()
                TradeManager:initiateNextTradeFromLobby()
            end)
        else
            print("[WS] Authentication failed")
        end
    end,

    -- Handle user status response
    user_status_response = function(msgData)
        local hasTrade = msgData.hasTrade or false
        local trade = msgData.trade
        local userId = msgData.userId
        local hasInventoryRequest = msgData.hasPendingRequest or false
        
        printLogs("[STATUS] Response received, has trade: " .. tostring(hasTrade) .. ", has inventory request: " .. tostring(hasInventoryRequest))
        
        if hasTrade and trade and userId then
            printLogs("[TRADE] Found trade for user: " .. tostring(userId))
            
            -- If we're not in an active trade, try to find the player and initiate
            if not TradeManager.state.Active then
                local player = Players:GetPlayerByUserId(tonumber(userId))
                if player then
                    printLogs("[TRADE] Starting trade with player: " .. player.Name)
                    initiateTradeRequest(player, trade)
                else
                    printLogs("[TRADE] Player not found in game: " .. tostring(userId))
                end
            else
                printLogs("[TRADE] Already in active trade, can't process new trade for: " .. tostring(userId))
            end
        else
            printLogs("[TRADE] No trade found for user: " .. tostring(userId or "unknown"))
        end
        
        if hasInventoryRequest then
            syncInventory(userId)
        else
            printLogs("[INVENTORY] No pending inventory request for: " .. tostring(userId or "unknown"))
        end
        
        return hasTrade and trade
    end,

    -- Handle request to get item details
    get_item_details = function(msgData)
        setupItemDetails()
    end,

    update_bot_inventory =function (msgData)
        syncInventory(botName)
    end,

    -- Default handler for unknown message types
    default = function(msgData)
        printLogs("[WS] Received unknown message type: " .. (msgData.type or "undefined"))
    end
}

-- Function to process WebSocket messages
local function handleWebSocketMessage(msg)
    local success, msgData = pcall(function() return HttpService:JSONDecode(msg) end)
    if not success then
        printLogs("[WS] Failed to decode message: " .. tostring(msg))
        return
    end

    -- Get message type
    local msgType = msgData.type
    if not msgType then
        printLogs("[WS] Received message with no type")
        return
    end

    -- Call appropriate handler for the message type
    if WebSocketHandlers[msgType] then
        return WebSocketHandlers[msgType](msgData)
    else
        return WebSocketHandlers.default(msgData)
    end
end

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
        
        -- Send authentication
        task.wait(1)
        local authMessage = {
            type = "set_bot",
            id = tostring(botId),
            authToken = SocketConfig.authToken
        }
        ws:Send(HttpService:JSONEncode(authMessage))
    end
    
    connectWebSocket()
end)

-- Send WebSocket message function - only handles sending
sendWSMessage = function(messageType, data) 
    -- Check connection status
    if not SocketConfig.isConnected or not SocketConfig.ws then
        return false, { message = "Not connected" }
    end
    
    -- Add message type to data
    data.type = messageType
    
    -- Send the message and return the result
    return pcall(function() 
        SocketConfig.ws:Send(HttpService:JSONEncode(data)) 
    end)
end

-- Add Ping Optimization coroutine
task.spawn(function()
    while true do
        task.wait(1)
        Ping = math.round(GameStats.PerformanceStats.Ping:GetValue())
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
        local Terrain = workspace:FindFirstChildOfClass('Terrain')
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
