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

type OfferItem = {
	Name: string,
	Quantity: number,
	Type: "Weapons" | "Pets",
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
}

-- Get user inventory from game
local function getUserInventoryFromGame(player: Player): any?
	local success, inventory = pcall(function()
		return game:GetService("ReplicatedStorage").Remotes.Extras.GetFullInventory:InvokeServer(player.Name)
	end)

	if not success or not inventory then
		return nil
	end

	-- Convert to dictionary format
	local formattedInventory = {}

	if inventory.Weapons and inventory.Weapons.Owned then
		for itemName, quantity in pairs(inventory.Weapons.Owned) do
			formattedInventory[itemName] = quantity
		end
	end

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
	if data.type == "bot_state_update" then
		if data.shouldAcceptRequests ~= nil then
			botState.shouldAcceptRequests = data.shouldAcceptRequests
			print("[BOT_STATE] Auto-accept updated:", botState.shouldAcceptRequests)
		end
	end
end

-- Register state update handler
if getgenv().WebSocketModule then
	getgenv().WebSocketModule.handleStateUpdate = handleStateUpdate
end

-- Trade Event Handlers (Bot just reports events to API)

-- Handle trade start
local function handleTradeStart(data: any)
	local Player1 = data.Player1.Player
	local Player2 = data.Player2.Player

	-- Determine which player is the user (not the bot)
	local user = Player1.UserId == getgenv().botId and Player2 or Player1

	print("[TRADE] Trade started with " .. user.Name .. " (UserId: " .. user.UserId .. ")")

	-- Send trade start event to API with all relevant data
	if getgenv().WebSocketModule then
		print("[TRADE] Sending trade start event to API")
		getgenv().WebSocketModule.sendWSMessage("trade_started", {
			botId = tostring(getgenv().botId),
			userId = tostring(user.UserId),
			username = user.Name,
			gameData = {
				userInventory = getUserInventoryFromGame(user),
				botInventory = getUserInventoryFromGame(LocalPlayer),
			},
		})
	end
end

-- Handle trade updates
local function handleTradeUpdate(data: any)
	local user = data.Player1.Player.UserId == getgenv().botId and data.Player2 or data.Player1
	local theirOffer = user.Offer

	-- Convert user items to format for API
	local userItems = {}
	if theirOffer then
		for i = 1, #theirOffer do
			local item = theirOffer[i]
			userItems[i] = {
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
			userId = tostring(user.Player.UserId),
			userItems = userItems,
			gameData = {
				userInventory = getUserInventoryFromGame(user),
				botInventory = getUserInventoryFromGame(LocalPlayer),
			},
		})
	end
end

-- Handle trade accept
local function handleTradeAccept(complete: boolean)
	if complete then
		-- Trade completed
		print("[TRADE] Trade completed")

		-- Send trade completion event to API
		print("[TRADE] Sending trade completion event to API")
		print(getgenv().WebSocketModule)
		if getgenv().WebSocketModule then
			getgenv().WebSocketModule.sendWSMessage("trade_completed", {
				botId = tostring(getgenv().botId),
			})
		end
		return
	end

	-- Send trade accept event to API for decision
	if getgenv().WebSocketModule then
		local _getTradeStatus: string, tradeState: TradeStatus = GetTradeStatus:InvokeServer()
		local user = getgenv().botId == tradeState.Player1.Player.UserId and tradeState.Player2 or tradeState.Player1

		local userOfferedItems: { OfferItem } = user.Offer
		local botOfferedItems: { OfferItem } = getgenv().botId == tradeState.Player1.Player.UserId
				and tradeState.Player2.Offer
			or tradeState.Player1.Offer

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
			receiveItems = formattedUserOfferedItems,
			giveItems = formattedBotOfferedItems,
		}
		getgenv().WebSocketModule.sendWSMessage("trade_accept_requested", {
			botId = tostring(getgenv().botId),
			tradeItems = tradeItems,
		})
	end
end

-- Handle trade decline
local function handleTradeDecline()
	print("[TRADE] Trade declined")

	-- Send trade decline event to API
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("trade_cancelled", {
			botId = tostring(getgenv().botId),
		})
	end
end

-- Set up trade event handlers
local function setupTradeHandlers()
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
}
