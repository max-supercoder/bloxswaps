-- Track script load time
local LoadStart = os.clock()

-- Core Services
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextChatService = game:GetService("TextChatService")
local HttpService = game:GetService("HttpService")
local Stats = game:GetService("Stats")
local CoreGui = game:GetService("CoreGui")
local VirtualUser = game:GetService("VirtualUser")

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local InventoryRemote = ReplicatedStorage.Remotes.Extras.GetFullInventory

local SendRequest = Trade:WaitForChild("SendRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local StartTrade = Trade:WaitForChild("StartTrade")

-- Environment Configuration
local GameSettings = settings()
local Camera = workspace.CurrentCamera
local Lighting = game:GetService("Lighting")
local UpdateServerSetting = ReplicatedStorage.Remotes.Extras.ChangeServerSetting

-- Bot Configuration
local LocalPlayer = Players.LocalPlayer
local botName = LocalPlayer.Name
local botId = LocalPlayer.UserId
local PlayerTwoId = 285646582

-- Storage Bot Configuration
local BotConfig = {    
    Performance = {
        MaxPing = 500,
        PingTimeout = 60,
        FPSCap = 30
    }
}

-- WebSocket Configuration
local SocketConfig = {
    url = "ws://10.0.2.2:3000/bot",
    authToken = "r19238471234",
    ws = nil,
    isConnected = false,
    isAuthenticated = false
}

-- WebSocket Callbacks
local WebSocketCallbacks = {}
local sendWSMessage

-- Bot Identification
local BotIdentification = {
    knownBots = {}, -- Format: {id: string, type: string}

    addBot = function(self, botIdToAdd, botType)
        if not botIdToAdd or botIdToAdd == "" then
            return
        end

        botIdToAdd = tostring(botIdToAdd)
        botType = botType

        -- Check if bot is already in the list and update it
        for i, existingBot in ipairs(self.knownBots) do
            if existingBot.id == botIdToAdd then
                self.knownBots[i].type = botType
                return
            end
        end

        -- Add new bot to list
        table.insert(self.knownBots, {
            id = botIdToAdd,
            type = botType
        })
    end,

    isBot = function(self, player)
        if not player then
            return false
        end

        local playerUserId = tostring(player.UserId)
        for _, knownBot in ipairs(self.knownBots) do
            if knownBot.id == playerUserId then
                return true
            end
        end

        return false
    end
}

-- Logging function
local lastLogTime = {}
local printLogs = function(message)
    local messageHash = message
    local currentTime = tick()

    if lastLogTime[messageHash] and (currentTime - lastLogTime[messageHash]) < 5 then
        return
    end

    lastLogTime[messageHash] = currentTime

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

-- Storage Bot Manager
local StorageBotManager = {
    state = {
        ActiveUserTrade = nil, -- Current trade being processed
    },

    -- Handle item request from trading bot
    handleItemRequest = function(self, tradingBotUserId, tradeDetails)
        if self.state.ActiveUserTrade then
            printLogs("[STORAGE] Already serving a user, request denied")
            return false
        end

        -- Set active user trade
        self.state.ActiveUserTrade = {
            tradingBotId = tradingBotUserId,
            tradeDetails = tradeDetails,
            step = "PREPARING"
        }

        -- Find the trading bot player
        local tradingBotPlayer = Players:GetPlayerByUserId(tradingBotUserId)
        if not tradingBotPlayer then
            printLogs("[STORAGE] Trading bot not found: " .. tradingBotUserId)
            self.state.ActiveUserTrade = nil
            return false
        end

        -- Start trade with trading bot to give items
        printLogs("[STORAGE] Starting trade with trading bot to provide items")
        SendRequest:InvokeServer(tradingBotPlayer)
        return true
    end,

    -- Handle completed user trade - receive items from trading bot
    handleUserTradeComplete = function(self, tradingBotUserId)
        if not self.state.ActiveUserTrade or 
           self.state.ActiveUserTrade.tradingBotId ~= tradingBotUserId then
            printLogs("[STORAGE] No matching active trade for trading bot: " .. tradingBotUserId)
            return false
        end

        -- Start trade with trading bot to receive user items
        printLogs("[STORAGE] Starting trade with trading bot to receive user items")
        self.state.ActiveUserTrade.step = "RECEIVING"
        
        local tradingBotPlayer = Players:GetPlayerByUserId(tradingBotUserId)
        if tradingBotPlayer then
            SendRequest:InvokeServer(tradingBotPlayer)
        end
        
        return true
    end,

    resetState = function(self)
        self.state.ActiveUserTrade = nil
    end
}

----------------------------------------------------------------------------------------------------
-- Inventory Management Functions
----------------------------------------------------------------------------------------------------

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

    -- Process inventory for Weapons
    local weapons = inventory.Weapons
    if weapons and type(weapons) == "table" and weapons.Owned then
        printLogs("[SYNC] Processing inventory for: " .. playerName)
        local formattedInventory = {}
        
        for item, quantity in pairs(weapons.Owned) do
            formattedInventory[item] = {
                quantity = quantity
            }
        end
        
        local data
        if playerName == botName then
            -- Bot inventory format
            data = {
                id = tostring(botId),
                name = botName,
                game = "MM2",
                inventory = formattedInventory,
                availableQuantity = availableQuantity
            }
        else
            -- User inventory format
            local success, userId = pcall(function()
                return Players:GetUserIdFromNameAsync(playerName)
            end)
            
            if not success then
                warn("[ERROR] Failed to get userId for:", playerName)
                return false
            end
            
            data = {
                userId = tostring(userId),
                inventory = formattedInventory,
                kick = true
            }
        end
    
        -- Send the inventory data
        local sendSuccess = sendWSMessage("set_user_inventory", data)
        return sendSuccess
    end
    
    return false
end

-- Setup Item Details
local function setupItemDetails()
    local formattedItems = {}
    local itemData = pcall(ReplicatedStorage.Database.Sync.Item)
    
    if next(itemData) then
        for itemInGameName, itemInfo in pairs(itemData) do
            if itemInfo.ItemType == "Knife" or itemInfo.ItemType == "Gun" and itemInfo.item ~= "DefaultGun" and itemInfo.item ~= "DefaultKnife" then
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
        printLogs("[ERROR] Failed to get weapon data from cache")
    end

    if next(formattedItems) then
        sendWSMessage("update_item_details", {
            items = formattedItems
        })
    else
        printLogs("[WARNING] No items found to sync")
    end
end

----------------------------------------------------------------------------------------------------
-- Trade Event Handlers
----------------------------------------------------------------------------------------------------

-- Start Trade Event
StartTrade.OnClientEvent:Connect(function(data)
    task.spawn(function()
        if StorageBotManager.state.ActiveUserTrade then
            local tradeStep = StorageBotManager.state.ActiveUserTrade.step
            
            if tradeStep == "PREPARING" then
                -- Give items to trading bot
                printLogs("[STORAGE] Giving items to trading bot")
                for category, items in pairs(StorageBotManager.state.ActiveUserTrade.tradeDetails.items.receiveItems) do
                    for itemName, quantity in pairs(items) do
                        for i = 1, quantity do
                            OfferItem:FireServer(itemName, category)
                        end
                    end
                end
            elseif tradeStep == "RECEIVING" then
                -- Don't add items, just accept what trading bot gives
                printLogs("[STORAGE] Ready to receive items from trading bot")
            end
        end
    end)
end)

-- Accept Trade Event
AcceptTrade.OnClientEvent:Connect(function(complete)
    local function handleTradeAccept()
        if not complete then
            -- Just accept the trade
            printLogs("[STORAGE] Accepting trade")
            AcceptTrade:FireServer(PlayerTwoId)
        else
            -- Trade completed
            printLogs("[STORAGE] Trade completed")
            StorageBotManager:resetState()
            
            -- Sync inventory after trade
            syncInventory(botName)
            for _, player in pairs(Players:GetPlayers()) do
                if not BotIdentification:isBot(player) then
                    syncInventory(player.Name)
                end
            end
        end
    end

    local success, error = pcall(handleTradeAccept)
    if not success then
        printLogs("[ERROR] Accept handler error: " .. tostring(error))
    end
end)

----------------------------------------------------------------------------------------------------
-- WebSocket Communication
----------------------------------------------------------------------------------------------------

-- WebSocket message handlers
local WebSocketHandlers = {
    get_item_details = function(msgData)
        setupItemDetails()
    end,

    update_bot_inventory = function(msgData)
        local availableQuantity = msgData.availableQuantity or false
        syncInventory(botName, availableQuantity)
    end,

    storage_item_request = function(msgData)
        local tradingBotUserId = tonumber(msgData.tradingBotId)
        local tradeDetails = msgData.tradeDetails

        printLogs("[STORAGE] Received item request from trading bot: " .. tradingBotUserId)
        StorageBotManager:handleItemRequest(tradingBotUserId, tradeDetails)
    end,

    storage_item_delivery = function(msgData)
        local tradingBotUserId = tonumber(msgData.tradingBotId)
        
        printLogs("[STORAGE] Received item delivery notification from trading bot: " .. tradingBotUserId)
        StorageBotManager:handleUserTradeComplete(tradingBotUserId, nil)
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

    -- Check if this is a callback response
    if msgData.messageId and WebSocketCallbacks[msgData.messageId] then
        local callback = WebSocketCallbacks[msgData.messageId]
        WebSocketCallbacks[msgData.messageId] = nil
        
        if callback then
            callback(msgData)
        end
        return
    end

    -- Handle non-callback messages
    local msgType = msgData.messageId
    if not msgType then
        printLogs("[WS] Received message with no type or messageId")
        return
    end

    if WebSocketHandlers[msgType] then
        return WebSocketHandlers[msgType](msgData)
    end
end

-- WebSocket connection
task.spawn(function()
    local function connectWebSocket()
        if SocketConfig.ws then
            pcall(function()
                SocketConfig.ws:Close()
            end)
            SocketConfig.ws = nil
        end

        SocketConfig.isConnected = false
        SocketConfig.isAuthenticated = false

        local success, ws = pcall(function()
            return WebSocket.connect(SocketConfig.url)
        end)

        if not success or not ws then
            print("[WS] Failed to connect, retrying in 10 seconds")
            task.delay(10, connectWebSocket)
            return
        end

        SocketConfig.isConnected = true
        SocketConfig.ws = ws

        ws.OnMessage:Connect(function(msg)
            handleWebSocketMessage(msg)
        end)

        ws.OnClose:Connect(function()
            SocketConfig.isConnected = false
            SocketConfig.isAuthenticated = false
            task.delay(10, connectWebSocket)
        end)

        -- Authentication
        task.wait(1)
        sendWSMessage("set_bot", {
            id = tostring(botId),
            authToken = SocketConfig.authToken
        }, function(response)
            if response and response.success then
                SocketConfig.isAuthenticated = true
                
                -- Process active bots
                if response.activeBots and type(response.activeBots) == "table" then
                    for _, botInfo in ipairs(response.activeBots) do
                        if type(botInfo) == "table" and botInfo.id then
                            BotIdentification:addBot(botInfo.id)
                        else
                            BotIdentification:addBot(botInfo)
                        end
                    end
                end

                BotIdentification:addBot(botId)
                printLogs("[STORAGE] Storage bot ready and waiting for requests")
            else
                print("[WS] Authentication failed")
            end
        end)
    end

    connectWebSocket()
end)

-- Send WebSocket message function
sendWSMessage = function(messageType, data, callback)
    if not SocketConfig.isConnected or not SocketConfig.ws then
        return false
    end

    local messageId = nil
    if callback then
        messageId = HttpService:GenerateGUID()
        WebSocketCallbacks[messageId] = callback
        data.messageId = messageId
    end

    data.type = messageType

    local success = pcall(function()
        SocketConfig.ws:Send(HttpService:JSONEncode(data))
    end)

    if not success and messageId then
        WebSocketCallbacks[messageId] = nil
    end

    return success
end

----------------------------------------------------------------------------------------------------
-- Performance Optimizations
----------------------------------------------------------------------------------------------------

-- Ping monitoring
local Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
local HighPing = 0

task.spawn(function()
    while true do
        task.wait(1)
        Ping = math.round(Stats.PerformanceStats.Ping:GetValue())
        if Ping > BotConfig.Performance.MaxPing then
            if HighPing > BotConfig.Performance.PingTimeout then
                printLogs("PING_TOO_HIGH " .. Ping)
                warn("[UPTIME] High ping detected - " .. "Ping" .. " (" .. Ping .. "ms" .. ")")
                game:Shutdown()
            else
                HighPing = HighPing + 1
            end
        else
            HighPing = 0
        end
    end
end)

-- Basic setup
task.spawn(function()
    UpdateServerSetting:FireServer("LobbyMode", true)
    DeclineRequest:FireServer()
    SetRequestsEnabled:FireServer(false)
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

-- Status indicator
task.spawn(function()
    local Hint = Instance.new("Hint")
    Hint.Text = "Storage Bot is Operational"
    Hint.Parent = CoreGui
    print(("Storage Bot | Successfully loaded in %.3f seconds"):format(os.clock() - LoadStart))
end) 