--!strict
-- Trade Handler Module for Bot

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local AcceptRequest = Trade:WaitForChild("AcceptRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")
local StartTrade = Trade:WaitForChild("StartTrade")
local UpdateTrade = Trade:WaitForChild("UpdateTrade")
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local GetTradeStatus = Trade:WaitForChild("GetTradeStatus")
local SendRequest = Trade:WaitForChild("SendRequest")

local function findPlayerByName(playerName: string): Player?
	local targetName = string.lower(playerName)
	for _, player in ipairs(Players:GetPlayers()) do
		local nameLower = string.lower(player.Name)
		if nameLower == targetName then
			return player
		end
	end
	return nil
end
type OfferItem = {
	Name: string,
	Quantity: number,
	Type: "Weapons" | "Pets" | "Misc",
}

type TradePlayer = {
	Player: Player,
	Offer: { OfferItem },
	Accepted: boolean,
}

type TradeStatus = {
	statusName: string,
	tradeState: {
		Locked: boolean,
		LastOffer: DateTime,
		Player2: TradePlayer,
		Player1: TradePlayer,
	},
}

-- Bot state for auto-accept
local botState = {
	shouldAcceptRequests = true,
	currentBotTradeId = nil :: number?,
	currentTradeNonce = nil :: string?,
}

-- Wait for botTradeId to be set by server (bot_state_update can arrive after game events)
local function waitForBotTradeId(): number?
	if botState.currentBotTradeId then
		return botState.currentBotTradeId
	end
	local capturedNonce = botState.currentTradeNonce
	for _ = 1, 50 do
		task.wait(0.1)
		if botState.currentBotTradeId then
			return botState.currentBotTradeId
		end
	end
	warn("[TRADE] Timed out waiting for botTradeId")
	if getgenv().WebSocketModule and capturedNonce then
		getgenv().WebSocketModule.sendWSMessage("trade_id_timeout", {
			botId = tostring(getgenv().botId),
			tradeNonce = capturedNonce,
		})
	end
	return nil
end

local itemsModule = nil

-- Load the item database module from the game
local function loadItemsModule()
	if itemsModule then
		return itemsModule
	end

	local success, result = pcall(function()
		local db = ReplicatedStorage:FindFirstChild("Database")
		if db and db:FindFirstChild("Sync") and db.Sync:FindFirstChild("Item") then
			local itemModule = db.Sync.Item
			if itemModule and itemModule:IsA("ModuleScript") then
				return require(itemModule)
			end
		end
		return nil
	end)

	if success and result then
		itemsModule = result
	end

	return itemsModule
end

-- Find item type from item name
local function findItemType(itemName: string): string?
	local module = loadItemsModule()
	if module and module[itemName] then
		return module[itemName].ItemType
	end
	return nil
end

local function getUserInventorySnapshot(player: Player): (any?, any?)
	local success, inventory = pcall(function()
		return game:GetService("ReplicatedStorage").Remotes.Extras.GetFullInventory:InvokeServer(player.Name)
	end)

	if not success or not inventory then
		return nil, nil
	end

	local formattedInventory = {}
	local inventoryByKey = {}
	local debugData = {
		rawItems = {},
		droppedUnknownType = {},
	}

	local function addItem(itemName: string, itemType: string, quantity: number)
		local key = itemName .. ":" .. itemType
		local existing = inventoryByKey[key]
		if existing then
			existing.quantity += quantity
			return
		end

		local entry = { quantity = quantity, type = itemType, inGameName = itemName }
		inventoryByKey[key] = entry
		table.insert(formattedInventory, entry)
	end

	local function appendOwnedItems(ownedItems: any, forcedType: string?, sectionName: string)
		if type(ownedItems) ~= "table" then
			return
		end

		for itemName, quantity in pairs(ownedItems) do
			if type(itemName) == "string" and type(quantity) == "number" and quantity > 0 then
				table.insert(debugData.rawItems, {
					name = itemName,
					section = sectionName,
					quantity = quantity,
				})

				local itemType = forcedType or findItemType(itemName)
				if itemType then
					addItem(itemName, itemType, quantity)
				else
					table.insert(debugData.droppedUnknownType, {
						name = itemName,
						section = sectionName,
						quantity = quantity,
					})
				end
			end
		end
	end

	appendOwnedItems(inventory.Weapons and inventory.Weapons.Owned, nil, "Weapons")
	appendOwnedItems(inventory.Pets and inventory.Pets.Owned, "Pet", "Pets")
	appendOwnedItems(inventory.Misc and inventory.Misc.Owned, "Misc", "Misc")

	for sectionName, sectionData in pairs(inventory) do
		if sectionName ~= "Weapons" and sectionName ~= "Pets" and sectionName ~= "Misc" then
			if type(sectionData) == "table" and sectionData.Owned then
				appendOwnedItems(sectionData.Owned, nil, sectionName)
			end
		end
	end

	return formattedInventory, debugData
end

-- Get user inventory from game
local function getUserInventoryFromGame(player: Player): any?
	local formattedInventory = getUserInventorySnapshot(player)
	return formattedInventory
end

-- Auto-accept trade requests (Bot checks with API before accepting)
local function startAutoAcceptLoop()
	task.spawn(function()
		while true do
			task.wait(1)

			-- Use local state instead of polling
			if botState.shouldAcceptRequests then
				AcceptRequest:FireServer()
			end
		end
	end)
end

-- Handle state updates from server
local function handleStateUpdate(data)
	print("[BOT_STATE] handleStateUpdate called:", data.type, "currentBotTradeId:", data.currentBotTradeId, "tradeNonce:", data.tradeNonce, "expected nonce:", botState.currentTradeNonce)
	if data.type == "bot_state_update" then
		if data.shouldAcceptRequests ~= nil then
			botState.shouldAcceptRequests = data.shouldAcceptRequests
			print("[BOT_STATE] Auto-accept updated:", botState.shouldAcceptRequests)
		end
		if data.currentBotTradeId ~= nil then
			if data.tradeNonce == botState.currentTradeNonce then
				botState.currentBotTradeId = data.currentBotTradeId
				print("[BOT_STATE] Current bot trade ID updated:", botState.currentBotTradeId)
			else
				warn("[BOT_STATE] Rejected stale bot_state_update: nonce mismatch, received:", data.tradeNonce, "expected:", botState.currentTradeNonce)
			end
		end
	end
end

-- Trade Event Handlers (Bot just reports events to API)

-- Handle trade start
local function handleTradeStart(data: any)
	local tradeNonce = tostring(math.random(1, 2 ^ 31))
	botState.currentTradeNonce = tradeNonce
	botState.currentBotTradeId = nil

	local Player1 = data.Player1.Player
	local Player2 = data.Player2.Player

	-- Determine which player is the user (not the bot)
	local user = Player1.UserId == getgenv().botId and Player2 or Player1

	print("[TRADE] Trade started with " .. user.Name .. " (UserId: " .. user.UserId .. ")")

	-- Send trade start event to API with all relevant data
	if getgenv().WebSocketModule then
		print("[TRADE] Sending trade start event to API")
		local userInventory = getUserInventoryFromGame(user)
		local botInventory, botInventoryDebug = getUserInventorySnapshot(LocalPlayer)

		getgenv().WebSocketModule.sendWSMessage("trade_started", {
			botId = tostring(getgenv().botId),
			userId = tostring(user.UserId),
			username = user.Name,
			tradeNonce = tradeNonce,
			gameData = {
				userInventory = userInventory,
				botInventory = botInventory,
				botInventoryDebug = botInventoryDebug,
			},
		})
	end
end

-- Handle trade updates
local function handleTradeUpdate(data: any)
	local user
	local bot
	if data.Player1.Player.UserId == LocalPlayer.UserId then
		user = data.Player2
		bot = data.Player1
	else
		user = data.Player1
		bot = data.Player2
	end

	-- Convert user items to format for API
	local userItems = {}
	if user.Offer then
		for i = 1, #user.Offer do
			local item = user.Offer[i]
			userItems[i] = {
				name = item[1],
				quantity = item[2],
				category = item[3],
			}
		end
	end

	local botItems = {}
	if bot.Offer then
		for i = 1, #bot.Offer do
			local item = bot.Offer[i]
			botItems[i] = {
				name = item[1],
				quantity = item[2],
				category = item[3],
			}
		end
	end

	print("[TRADE] User updated trade with " .. #userItems .. " items")

	-- Send trade update event to API
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("trade_updated", {
			botId = tostring(getgenv().botId),
			botTradeId = waitForBotTradeId(),
			userId = tostring(user.Player.UserId),
			userItems = userItems,
			botItems = botItems,
		})
	end
end

-- Handle trade accept
local function handleTradeAccept(complete: boolean)
	if complete then
		-- Trade completed
		print("[TRADE] Trade completed")
		local tradeId = botState.currentBotTradeId

		-- Send trade completion event to API
		print("[TRADE] Sending trade completion event to API")
		if getgenv().WebSocketModule then
			getgenv().WebSocketModule.sendWSMessage("trade_completed", {
				botId = tostring(getgenv().botId),
				botTradeId = tradeId or waitForBotTradeId(),
			})
		end

		-- Only clear if a new trade hasn't already replaced it
		if botState.currentBotTradeId == tradeId then
			botState.currentBotTradeId = nil
			botState.currentTradeNonce = nil
		end
		return
	end

	-- Send trade accept event to API for decision
	if getgenv().WebSocketModule then
		local _getTradeStatus: string, tradeState: TradeStatus = GetTradeStatus:InvokeServer()
		local user
		local bot
		if tradeState.Player1.Player.UserId == LocalPlayer.UserId then
			user = tradeState.Player2
			bot = tradeState.Player1
		else
			user = tradeState.Player1
			bot = tradeState.Player2
		end

		local userOfferedItems: { OfferItem } = user.Offer
		local botOfferedItems: { OfferItem } = bot.Offer

		local formattedUserOfferedItems = {}

		for i = 1, #userOfferedItems do
			local item = userOfferedItems[i]
			formattedUserOfferedItems[i] = {
				name = item[1],
				quantity = item[2],
				category = item[3],
			}
		end

		local formattedBotOfferedItems = {}
		for i = 1, #botOfferedItems do
			local item = botOfferedItems[i]
			formattedBotOfferedItems[i] = {
				name = item[1],
				quantity = item[2],
				category = item[3],
			}
		end

		local tradeItems = {
			userItems = formattedUserOfferedItems,
			botItems = formattedBotOfferedItems,
		}
		getgenv().WebSocketModule.sendWSMessage("trade_accept_requested", {
			botId = tostring(getgenv().botId),
			botTradeId = waitForBotTradeId(),
			tradeItems = tradeItems,
		})
	end
end

-- Handle trade decline
local function handleTradeDecline()
	print("[TRADE] Trade declined")
	local tradeId = botState.currentBotTradeId

	-- Send trade decline event to API
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("trade_cancelled", {
			botId = tostring(getgenv().botId),
			botTradeId = tradeId or waitForBotTradeId(),
		})
	end

	-- Only clear if a new trade hasn't already replaced it
	if botState.currentBotTradeId == tradeId then
		botState.currentBotTradeId = nil
		botState.currentTradeNonce = nil
	end
end

local function sendTradeRequest(playerName: string): boolean
	local player = findPlayerByName(playerName)
	if player then
		SendRequest:InvokeServer(player)
		return true
	end
	return false
end

-- Set up trade event handlers
local function setupTradeHandlers()
	-- Register state update handler (must happen here, after WebSocketModule is created)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.handleStateUpdate = handleStateUpdate
	end

	-- Disconnect existing handlers
	repeat
		task.wait(0.1)
	until StartTrade.OnClientEvent ~= nil

	for _, connection in pairs(getconnections(StartTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(UpdateTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(AcceptTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(DeclineTrade.OnClientEvent)) do
		connection:Disconnect()
	end

	-- Set up new handlers
	StartTrade.OnClientEvent:Connect(handleTradeStart)
	UpdateTrade.OnClientEvent:Connect(handleTradeUpdate)
	AcceptTrade.OnClientEvent:Connect(handleTradeAccept)
	DeclineTrade.OnClientEvent:Connect(handleTradeDecline)
end

-- Export functions
getgenv().TradeHandlerModule = {
	startAutoAcceptLoop = startAutoAcceptLoop,
	setupTradeHandlers = setupTradeHandlers,
	getUserInventoryFromGame = getUserInventoryFromGame,
	sendTradeRequest = sendTradeRequest
}
