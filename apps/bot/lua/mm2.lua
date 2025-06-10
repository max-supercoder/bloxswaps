-- Track script load time
local LoadStart = os.clock()

-- Core Services
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextChatService = game:GetService("TextChatService")
local HttpService = game:GetService("HttpService")

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")

local AcceptRequest = Trade:WaitForChild("AcceptRequest")
local SendRequest = Trade:WaitForChild("SendRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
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
local sendWSMessage
local TradeManager
local requestTrade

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
        TimeToInteract = 50, -- How long (seconds) a user has to add an item before the trade cancels
        MaxTradeDuration = 120, -- Maximum time (seconds) for a trade to complete
        TimeToAccept = 35, -- How long (seconds) a user has to accept the trade AFTER the bot adds and user items are verified

        -- Request limits
        MaxTradeAttempts = 2,
        NotFoundUserCooldown = 15
    }
}

-- Performance Monitoring
local Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
local HighPing = 0

-- Prevent trade UI from resetting
--LocalPlayer.PlayerGui.TradeGUI.ResetOnSpawn = true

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
            message = message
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

-- Centralized message sending function with anti-censorship variations
local function sendBotMessage(messageType, playerName, extraData)
    if not playerName then 
        warn("[CHAT] No player name provided for message type: " .. tostring(messageType))
        return 
    end
    
    -- Ensure player name is always lowercase
    playerName = tostring(playerName):lower()
    
    -- Single message template per type
    local messageTemplates = {
        trade_cancelled = "Hi %s | your trade has been cancelled",
        extra_items = "Hi %s | Please only add the exact items requested in the trade.",
        level_requirement = "Hi %s | Please level up to 10 unlock trade",
        trade_request = "Hi %s | Please accept my trade request",
        thank_you = "Hi %s | Thanks you for using BloxSwaps!",
        items_needed = "Hi %s | Items needed: %s",
        required_items_not_found = "Hi %s | You do not have the required items"
    }
    
    -- Get template for the message type
    local template = messageTemplates[messageType]
    if not template then
        warn("[CHAT] Unknown message type: " .. tostring(messageType))
        return
    end
    
    -- Apply small variations to avoid censorship
    local variations = {
        ["Hi"] = {"H.i", "Hey", "To", "T.o"},
        ["your"] = {"your", "ur", "yr"},
        ["has been"] = {"has been", "is", "was"},
        ["Please"] = {"Please", "Pls", "Plz"},
        ["Thanks"] = {"Thanks", "Thx", "Thank you"}
    }
    
    local message = template
    -- Apply 1-2 random variations
    local keys = {}
    for k in pairs(variations) do
        table.insert(keys, k)
    end
    
    -- Shuffle keys
    for i = #keys, 2, -1 do
        local j = math.random(i)
        keys[i], keys[j] = keys[j], keys[i]
    end
    
    -- Apply 1-2 variations
    local numChanges = math.random(1, 2)
    for i = 1, math.min(numChanges, #keys) do
        local key = keys[i]
        if message:find(key) then
            local options = variations[key]
            local replacement = options[math.random(#options)]
            message = message:gsub(key, replacement, 1)
        end
    end
    
    -- Format the message based on whether extra data is provided
    if extraData then
        message = string.format(message, playerName, extraData)
    else
        message = string.format(message, playerName)
    end
    
    -- Send the message
    TextChatService.TextChannels.RBXGeneral:SendAsync(message)
    
    return message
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
        DeclinedTrades = {}, -- Track declined trades by userId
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
            self:createTimeout("tradeTimeout", BotConfig.Limits.MaxTradeDuration, function()
                printLogs("[DEBUG] tradeTimeout fired at: " .. tick() .. " | Active: " .. tostring(TradeManager.state.Active) .. " | Completed: " .. tostring(TradeManager.state.Completed))

                if TradeManager.state.Active and not TradeManager.state.Completed then
                    printLogs("[TRADE] Trade timed out after " .. BotConfig.Limits.MaxTradeDuration .. " seconds")
                    
                    if TradeManager.updateTradeStatus then
                       TradeManager:updateTradeStatus("CANCELLED", "Max Duration")
                    else
                       warn("[tradeTimeout] TradeManager or updateTradeStatus not found for timeout callback.")
                    end
                end
            end)
        end,

        interactionTimeout = function(self) -- self is TradeManager.timeouts
            self:createTimeout("interactionTimeout", BotConfig.Limits.TimeToInteract, function()
                printLogs("[DEBUG] interactionTimeout fired at: " .. tick() .. " | Active: " .. tostring(TradeManager.state.Active) .. " | BotItemsAdded: " .. tostring(TradeManager.state.BotItemsAdded) .. " | ValidationPassed: " .. tostring(TradeManager.state.ValidationPassed))

                if TradeManager.state.Active and TradeManager.state.BotItemsAdded and not TradeManager.state.ValidationPassed and not TradeManager.state.Completed and not TradeManager.state.Cancelling then
                    printLogs("[TRADE] Interaction timed out after " .. BotConfig.Limits.TimeToInteract .. " seconds")
                    if TradeManager.updateTradeStatus then
                       TradeManager:updateTradeStatus("CANCELLED", "Interaction Timeout")
                    else
                       warn("[interactionTimeout] TradeManager or updateTradeStatus not found for timeout callback.")
                    end
                end
            end)
        end,

        cancelAllTimeouts = function(self) -- self is TradeManager.timeouts
            if not self.timeouts or next(self.timeouts) == nil then
                self.timeouts = {} -- Ensure the storage table exists
                return
            end
            
            for name, timeoutData in pairs(self.timeouts) do -- Iterate the storage
                if timeoutData and timeoutData.threadId then 
                    pcall(task.cancel, timeoutData.threadId) -- Cancel the thread
                end
            end
            self.timeouts = {} -- Clear the storage
        end,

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
        self.state.LastInteractionTime = tick()
        self.state.StartTime = tick()
        self.state.TradeId = tradeDetails.tradeId
        self.state.UserId = tostring(userId)
        self.state.Player = Players:GetPlayerByUserId(userId)
        self.state.Username = Players:GetNameFromUserIdAsync(userId)
        self.state.TradeDetails = tradeDetails
        self.state.TradedWithStorageBot = false
        self.state.BotTrade = false
        -- Set up trade timeout
        self:tradeTimeout()

        return true
    end,

    resetState = function(self)
        printLogs("[DEBUG] resetState called at: " .. tick())
        
        -- Cancel all timeouts first
        if self.timeouts then
            for name, timeoutData in pairs(self.timeouts) do
                if timeoutData and timeoutData.threadId then 
                    printLogs("[DEBUG] Cancelling timeout: " .. name)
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
        task.delay(7, function()
            self:initiateNextTradeFromLobby()
        end)
    end,

    updateTradeStatus = function(self, status, reason)
        printLogs(string.format("[DEBUG] updateTradeStatus called with: %s | Current state - Cancelling: %s, Completed: %s | Time: %s", 
            status, tostring(self.state.Cancelling), tostring(self.state.Completed), tick()))
        
        -- Prevent double finalization attempts
        if (status == "CANCELLED" and self.state.Cancelling) or 
           (status == "COMPLETED" and self.state.Completed) then
            printLogs("[DEBUG] updateTradeStatus blocked - already finalized")
            return
        end
        
        -- Set appropriate state flags
        if status == "CANCELLED" then
            self.state.Cancelling = true
            printLogs("[TRADE] Cancelling trade: " .. (reason or "No reason provided"))
            
            -- Send decline to server if needed
            if self.state.TradeId and self.state.UserId then
                DeclineTrade:FireServer()
                sendBotMessage("trade_cancelled", self.state.Username)
            end
        elseif status == "COMPLETED" then
            if not self.state.Active then 
                printLogs("[DEBUG] COMPLETED status blocked - trade not active")
                return
            end
            self.state.Completed = true
            printLogs("[TRADE] Completing trade with " .. self.state.UserId)
            
        else
            printLogs("[ERROR] Invalid trade status: " .. tostring(status))
            return
        end

        printLogs(string.format("[DEBUG] Sending WebSocket status: %s for trade: %s", status, self.state.TradeId))
        
        -- Send WebSocket update about trade status
        sendWSMessage("update_trade_status", {
            status = status,
            tradeId = self.state.TradeId,
            userId = self.state.UserId,
            giveItems = self.state.TradeDetails.items.giveItems,
            reason = reason
        })
        

        task.delay(1, function()
            self:resetState()
        end)
    end,

        checkUserStatus = function(self, player)
        if not player or not player.Parent then
            return
        end
        
        -- Skip self and bots
        if player.UserId == botId or BotIdentification:isBot(player) then
            return
        end
        
        sendWSMessage("user_status", {
            userId = tostring(player.UserId)
        }, function(tradeResponse)
            
            if tradeResponse then
                local hasTrade = tradeResponse.hasTrade or false
                local trade = tradeResponse.trade
                local checkNextUser = tradeResponse.checkNextUser or false

                -- If server tells us to check next user, skip this player
                if checkNextUser then
                    printLogs("[TRADE] Player " .. player.Name .. " assigned to another bot, skipping")
                    return
                end
                
                -- Only proceed if this bot is assigned to handle this player
                if hasTrade and trade and player.Parent then
                    if not self.state.Active then
                        requestTrade(player, trade, false)
                    end
                end
            
            end
        end)
    end,
    
    -- New method to initiate next trade from lobby
    initiateNextTradeFromLobby = function(self)
        if self.state.Active then
            return
        end

        local players = Players:GetPlayers()
        
                    -- Create a recursive function to process players one by one
        local function checkNextPlayer(index)
            -- Check if we're still free to start a trade
            if self.state.Active then
                return
            end
            
            -- Base case: no more players to check
            if index > #players then
                return
            end
            
            local player = players[index]
            
            -- Skip bots and self
            if player.UserId == botId or BotIdentification:isBot(player) then
                checkNextPlayer(index + 1)
                return
            end
            self:checkUserStatus(player)
            
            -- Short delay before checking next player to prevent race conditions
            task.delay(0.5, function()
                checkNextPlayer(index + 1)
            end)
        end
        
        -- Start the recursive chain with the first player
        checkNextPlayer(1)
    end
}


-- Combined function to verify trade items and send request messages
local function verifyAndRequestItems(playerName, expectedItems, actualItemsList, isInitialRequest)
    if not playerName then return false end

    local weaponData = pcall(ReplicatedStorage.Database.Sync.Item)
    local formattedItems = {}

    -- Check if user needs to add any items
    local hasExpectedItems = false
    if expectedItems then
        for category, items in pairs(expectedItems) do
            if next(items) then -- Check if category has any items
                hasExpectedItems = true
                break
            end
        end
    end
    
    -- Process item for message formatting
    local function processItemForMessage(itemName, quantity, category)
        local displayName = (category == "Weapons" and weaponData[itemName] and weaponData[itemName].ItemName) or itemName
        local itemText = quantity > 1 and (displayName .. " x" .. quantity) or displayName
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
            
            sendBotMessage("items_needed", playerName, table.concat(formattedItems, ", "))
        end
        return true -- No verification needed for initial request
    else
        -- Fast path: If no items expected, just check user didn't add anything
        if not hasExpectedItems then
            local isValid = #actualItemsList == 0
            TradeManager.state.ValidationPassed = isValid
            
            if not isValid then
                printLogs("[TRADE] Verification failed - user added items when none were expected")
                sendBotMessage("extra_items", playerName)
            else
                printLogs("[TRADE] Verification passed - no items expected or added")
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
                printLogs("[TRADE] Verification failed with " .. #missingItems .. " missing items")
                sendBotMessage("items_needed", playerName, table.concat(formattedItems, ", "))
            elseif hasExtraItems then
                printLogs("[TRADE] Verification failed - user added extra items not in trade")
                sendBotMessage("extra_items", playerName)
            end
        else
            printLogs("[TRADE] Verification passed - all items match exactly")
        end
        
        return isValid, missingItems
    end
end

-- Single function to handle all trade request scenarios (initial + retries)
requestTrade = function(player, tradeDetails, isRetry)
    -- For initial requests, do full validation and setup
    if not isRetry then
        -- Skip if already in an active trade
        if TradeManager.state.Active then
            return false
        end
        
        -- Check if client is loaded before proceeding
        if player:GetAttribute("ClientLoaded") ~= true then
            -- Wait for client to load and recursively call
            
            local clientLoadConnection
            clientLoadConnection = player:GetAttributeChangedSignal("ClientLoaded"):Connect(function()
                if player:GetAttribute("ClientLoaded") == true then
                    if clientLoadConnection then
                        clientLoadConnection:Disconnect()
                        clientLoadConnection = nil
                    end
                    requestTrade(player, tradeDetails, false)
                end
            end)
            return false
        end
        
        -- Don't allow new trades if already in a bot trade session
        if TradeManager.state.BotTrade then
            printLogs("[TRADE] Already in bot trade sequence, skipping user trade request")
            return false
        end

        -- Initialize trade with the player's trade details
        if not TradeManager:initialize(tradeDetails, player.UserId) then
            return false
        end
        
        -- Check if we're trading with another bot 
        local isBotTrade = BotIdentification:isBot(player)
        if isBotTrade then
            printLogs("[TRADE] Bot-to-bot trade detected, setting TradedWithStorageBot flag")
            TradeManager.state.BotTrade = true
        end

        -- For player trades (not bot trades), perform additional checks
        if not isBotTrade then
            -- Check if player is level 10 or above and prestige 1 or above
            if player:GetAttribute("Level") < 10 and player:GetAttribute("Prestige") == 0 then
                sendBotMessage("level_requirement", player.Name)
                TradeManager:updateTradeStatus("CANCELLED", "Player is less than level 10")
                return false
            end
        end
        
        -- Set initial attempt tracking
        BotConfig.Limits.lastTradeRequestAttempt = tick()
        BotConfig.Limits.currentTradeAttempt = 1
    else
        -- For retries, just increment attempt counter
        BotConfig.Limits.currentTradeAttempt = (BotConfig.Limits.currentTradeAttempt or 1) + 1
    end

    -- Send the trade request
    local requestType = isRetry and "retry" or "initial"
    printLogs("[TRADE] Sending " .. requestType .. " trade request to " .. player.Name .. " (attempt " .. 
              (BotConfig.Limits.currentTradeAttempt or 1) .. "/" .. BotConfig.Limits.MaxTradeAttempts .. ")")
    
    TradeManager.state.TradeRequestSentTime = tick()
    if TradeManager.state.TradedWithStorageBot == true and TradeManager.state.Cancelling == false and TradeManager.state.Completed == false then
        sendBotMessage("trade_request", player.Name)
        SendRequest:InvokeServer(player)
    end
    return true
end


-- Function to handle trade request retries after declines
local function handleTradeDecline(declineType)
    local userId = TradeManager.state.UserId
    if not userId then
        printLogs("[TRADE] " .. declineType .. " declined but no userId found. Resetting state.")
        TradeManager:resetState()
        return
    end

    -- Track declines for this user
    TradeManager.state.DeclinedTrades[userId] = (TradeManager.state.DeclinedTrades[userId] or 0) + 1
    
    -- Get current attempt count
    local currentAttempt = BotConfig.Limits.currentTradeAttempt or 1
    
    -- Check if we should retry
    if currentAttempt < BotConfig.Limits.MaxTradeAttempts then
        printLogs("[TRADE] " .. declineType .. " declined, retrying in 3 seconds...")
        
        -- Get the player and retry after a simple delay
        local player = TradeManager.state.Player
        task.wait(3)
        requestTrade(player, TradeManager.state.TradeDetails, true)
    else
        -- Max attempts reached
        printLogs("[TRADE] " .. declineType .. " declined after max attempts: " .. userId)
        
        local reason = declineType == "Trade request" and "Trade Request Declined After Max Attempts" or "User Declined Multiple Times"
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
end

-- Player Added Event
Players.PlayerAdded:Connect(function(player)
    -- Run in protected call to catch any errors
    pcall(function()
        -- Skip processing the bot itself
        if player.UserId == botId or BotIdentification:isBot(player) then
            printLogs("[PLAYER] Bot joined game")
            return
        end

        -- Wait for character to load
        if not player.Character then
            player.CharacterAdded:Wait()
        end
        
        TradeManager:checkUserStatus(player)
    end)
end)

-- Player Removing Event
Players.PlayerRemoving:Connect(function(player)
    if not player then return end
    -- Run in protected call to catch any errors
    pcall(function()
        task.delay(5, function()
        if TradeManager.state.Active and 
           TradeManager.state.UserId == tostring(player.UserId) and 
           not TradeManager.state.Cancelling and 
           not TradeManager.state.Completed then
                print("[PLAYER] Player removing: " .. player.Name)
                TradeManager:updateTradeStatus("CANCELLED", "Player Left")
            end
        end)
    end)
end)
----------------------------------------------------------------------------------------------------
-- Trade System
----------------------------------------------------------------------------------------------------
--incoming trade request
SendRequest.OnClientInvoke = function(Sender)
    --if bot, accept request
    if BotIdentification:isBot(Sender) then
        AcceptRequest:FireServer()
    else
        DeclineRequest:FireServer()
    end
end

-- Start Trade
StartTrade.OnClientEvent:Connect(function(data)
    task.spawn(function()
    -- Skip validation and timeout for bot-to-bot trades
    if TradeManager.state.BotTrade then
    printLogs("[TRADE] Bot trade - skipping initial validation and timeout")
    else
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
            verifyAndRequestItems(
                TradeManager.state.Username,
                TradeManager.state.TradeDetails.items.giveItems,
                TradeManager.state.UserItemsAdded,
                true -- This is an initial request
            )
            TradeManager:interactionTimeout()
        end
    end)
end)


-- Update Trade
UpdateTrade.OnClientEvent:Connect(function(data)
    -- Skip completely for bot-to-bot trades
    if TradeManager.state.BotTrade then
        printLogs("[TRADE] Skipping UpdateTrade processing for bot-to-bot trade")
        return
    end

    local function handleTradeUpdate()
        -- bot is always the second player since we're sending the request
        local theirOffer = data["Player2"].Offer
        if not TradeManager.state.BotItemsAdded then
            printLogs("[TRADE] Waiting for bot to finish adding items")
            return
        end

        -- Process user items directly here
        if theirOffer then
            -- Clear previous items to avoid duplicates
            TradeManager.state.UserItemsAdded = {}
            
            -- Add items to TradeManager.state.UserItemsAdded in the original array format
            -- This is needed for the verification function
            for _, item in ipairs(theirOffer) do
                local name = item[1]
                local quantity = item[2]
                local category = item[3]
                
                table.insert(TradeManager.state.UserItemsAdded, {name, quantity, category})
                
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


-- Update the AcceptTrade handler to capture and print all arguments
AcceptTrade.OnClientEvent:Connect(function(...)
    -- Capture all arguments
    local args = {...}
    
    -- Extract the complete value from the first argument
    local complete = args[1]

    local function handleTradeAccept()
        -- Only verify and accept if this is NOT the completion event
        if not complete then
            -- Skip validation for bot-to-bot trades
            if TradeManager.state.BotTrade then
                printLogs("[TRADE] Bot trade - skipping validation and auto-accepting")
                AcceptTrade:FireServer(PlayerTwoId)
            else
                -- Regular user trade - perform validation
                verifyAndRequestItems(
                    TradeManager.state.Username,
                    TradeManager.state.TradeDetails.items.giveItems,
                    TradeManager.state.UserItemsAdded,
                    false
                )

                if TradeManager.state.ValidationPassed then
                    printLogs("[TRADE] Accepting trade with " .. TradeManager.state.UserId)
                    AcceptTrade:FireServer(PlayerTwoId)
                end
            end
        else
            printLogs("[DEBUG] Trade completion detected - starting 3 second delay at: " .. tick())
            
            -- Handle completion logic separately
            if not TradeManager.state.BotTrade then
                sendBotMessage("thank_you", TradeManager.state.Username)
            end
            
            printLogs("[TRADE] Trade completed with " .. TradeManager.state.UserId)
            
            -- For bot trades, keep the TradedWithStorageBot flag
            local isBotTrade = TradeManager.state.BotTrade
            
            task.delay(3, function()
                printLogs("[DEBUG] 3-second delay expired, calling COMPLETED at: " .. tick())
                TradeManager:updateTradeStatus("COMPLETED", nil)
                
                -- If this was a bot trade, restore the flag as it will be reset in updateTradeStatus
                if isBotTrade then
                    TradeManager.state.TradedWithStorageBot = true
                end
            end)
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
                    for _, botInfo in ipairs(response.activeBots) do
                        if type(botInfo) == "table" and botInfo.id then
                            BotIdentification:addBot(botInfo.id)
                        else
                            BotIdentification:addBot(botInfo)
                        end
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
                printLogs("PING_TOO_HIGH " .. Ping)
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
    -- Lobby Mode
    UpdateServerSetting:FireServer("LobbyMode", true)
    -- Decline Request to avoid being stuck in a trade request
    DeclineRequest:FireServer()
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

