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

type BotAction =
	"accept_trade_request"
	| "decline_trade_request"
	| "add_items_to_trade"
	| "accept_trade"
	| "decline_trade"
	| "set_auto_accept"
	| "send_user_message"
-- Bot Action Handler - Bot just executes what the API tells it to do
local function handleBotAction(action: BotAction, data: any)
	print("[BOT_ACTION] Executing action:", action)

	if action == "accept_trade_request" then
		AcceptRequest:FireServer()
		print("[BOT_ACTION] Accepted trade request")
	elseif action == "decline_trade_request" then
		DeclineRequest:FireServer()
		print("[BOT_ACTION] Declined trade request")
	elseif action == "add_items_to_trade" then
		if data and data.items then
			for category, items in pairs(data.items) do
				for itemName, quantity in pairs(items) do
					for _ = 1, quantity do
						OfferItem:FireServer(itemName, category)
					end
				end
			end
			print("[BOT_ACTION] Added items to trade")
		end
	elseif action == "accept_trade" then
		AcceptTrade:FireServer(game.PlaceId * 2)
		print("[BOT_ACTION] Accepted trade")
	elseif action == "decline_trade" then
		DeclineTrade:FireServer()
		print("[BOT_ACTION] Declined trade")
	elseif action == "set_auto_accept" then
		-- API controls whether bot should auto-accept
		-- This will be handled by the auto-accept loop checking API state
		print("[BOT_ACTION] Auto-accept setting updated")
	elseif action == "send_user_message" then
		-- Forward to messaging module
		if getgenv().MessagingModule and getgenv().MessagingModule.handleSendUserMessage then
			getgenv().MessagingModule.handleSendUserMessage(data)
		else
			print("[BOT_ACTION] Messaging module not available")
		end
	else
		print("[BOT_ACTION] Unknown action:", action)
	end
end

-- Data Collection Functions (Bot provides data to API)

-- Get user level and prestige from game
local function getUserGameData(player: Player): any?
	local success, level = pcall(function()
		return player:GetAttribute("Level") or 0
	end)

	local success2, prestige = pcall(function()
		return player:GetAttribute("Prestige") or 0
	end)

	if success and success2 then
		return {
			userLevel = level,
			userPrestige = prestige,
		}
	end

	return nil
end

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

			-- Check with API if we should accept trade requests
			if getgenv().WebSocketModule then
				getgenv().WebSocketModule.sendWSMessage("check_should_accept_requests", {
					botId = tostring(getgenv().botId),
				}, function(response)
					if response and response.shouldAccept then
						AcceptRequest:FireServer()
					end
				end)
			end
		end
	end)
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
				userLevel = getUserGameData(user) and getUserGameData(user).userLevel,
				userPrestige = getUserGameData(user) and getUserGameData(user).userPrestige,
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
			userId = tostring(user.UserId),
			userItems = userItems,
			gameData = {
				userLevel = getUserGameData(user) and getUserGameData(user).userLevel,
				userPrestige = getUserGameData(user) and getUserGameData(user).userPrestige,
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
		getgenv().WebSocketModule.sendWSMessage("trade_declined", {
			botId = tostring(getgenv().botId),
		})
	end
end

-- Set up trade event handlers
local function setupTradeHandlers()
	-- Disconnect existing handlers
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
	handleBotAction = handleBotAction,
	startAutoAcceptLoop = startAutoAcceptLoop,
	setupTradeHandlers = setupTradeHandlers,
	getUserGameData = getUserGameData,
	getUserInventoryFromGame = getUserInventoryFromGame,
}
