--!strict
-- Bot Actions Module (Adopt Me) - handles all bot-initiated actions, not just trading
-- Uses clean communication patterns with clear separation between messageId and requestId

local Players = game:GetService("Players")
-- Type for allowed bot actions
export type BotAction =
	"cancel_trade"
	| "accept_trade"
	| "decline_trade"
	| "add_items_to_trade"
	| "send_user_message"
	| "get_user_inventory"
	| "get_all_players"

-- Clean communication types
type MessageId = string -- WebSocket message ID for async communication

-- Helper function to send unified response
local function sendResponse(messageId: string, success: boolean, responseData: any, error: string?)
	if messageId then
		local response = {
			botId = tostring(getgenv().botId),
			success = success,
			data = responseData,
		}
		if error then
			response.error = error
		end
		response.messageId = messageId
		getgenv().WebSocketModule.sendWSMessage("bot_action_response", response)
	else
		warn("[BOT_ACTION] No messageId found in data:", messageId)
	end
end

-- Helper function to execute trade action with logging
local function executeTradeAction(actionName: string, tradeFunction: () -> ()): (boolean, string?)
	local success, err = pcall(tradeFunction)

	if success then
		print("[BOT_ACTION] " .. actionName .. " successful")
	else
		warn("[BOT_ACTION] Failed to " .. actionName .. ":", err)
	end

	return success, err
end

local function getTradeModule()
	return getgenv().TradeHandlerModule
end

-- Action handlers table
local actionHandlers = {

	cancel_trade = function(messageId: string, data: any)
		local startTime = os.clock()

		local success, err = executeTradeAction("cancel trade", function()
			getTradeModule().declineActiveTrade()
		end)

		local executionTime = os.clock() - startTime

		sendResponse(messageId, success, {
			action = "cancel_trade",
			error = not success and err or nil,
			executionTime = executionTime,
		})
	end,

	accept_trade = function(messageId: string, data: any)
		-- Adopt Me requires AcceptNegotiation -> (confirmation stage) -> ConfirmTrade,
		-- with verification against ClientData because of the server negotiation lock.
		local accepted, reason
		local success, err = pcall(function()
			accepted, reason = getTradeModule().acceptTradeFlow()
		end)

		local ok = success and accepted == true

		sendResponse(messageId, ok, {
			action = "accept_trade",
			result = reason,
			error = (not ok) and (err or reason) or nil,
		})
	end,

	decline_trade = function(messageId: string, data: any)
		local success, err = executeTradeAction("decline trade", function()
			getTradeModule().declineActiveTrade()
		end)

		sendResponse(messageId, success, {
			action = "decline_trade",
			error = not success and err or nil,
		})
	end,

	add_items_to_trade = function(messageId: string, data: any)
		if data and data.items then
			local successCount = 0
			local errorCount = 0
			local tradeModule = getTradeModule()
			local usedUniqueIds: { [string]: boolean } = {}

			for _, item in ipairs(data.items) do
				local quantity = item.quantity or 1
				local label = item.displayName or item.name or "?"
				for _ = 1, quantity do
					print("[BOT_ACTION] Finding pet for:", label, "qty remaining in line")
					local uniqueId = tradeModule.findOwnPetUniqueId({
						displayName = item.displayName,
						rarity = item.rarity,
						neon = item.neon,
						megaNeon = item.megaNeon,
						flyable = item.flyable,
						rideable = item.rideable,
						excludeUniqueIds = usedUniqueIds,
					})

					if uniqueId and tradeModule.addItemToOffer(uniqueId) then
						usedUniqueIds[tostring(uniqueId)] = true
						successCount = successCount + 1
					else
						errorCount = errorCount + 1
						warn("[BOT_ACTION] Failed to add item:", label)
					end

					task.wait(0.35)
				end
			end

			sendResponse(messageId, errorCount == 0, {
				action = "add_items_to_trade",
				itemsAdded = successCount,
				itemsFailed = errorCount,
				totalItems = successCount + errorCount,
			})

			print("[BOT_ACTION] Added items to trade - Success:", successCount, "Failed:", errorCount)
		else
			warn("[BOT_ACTION] No items provided for add_items_to_trade")
			sendResponse(messageId, false, {}, "No items provided for add_items_to_trade")
		end
	end,

	send_user_message = function(messageId: string, data: any)
		if getgenv().MessagingModule and getgenv().MessagingModule.handleSendUserMessage then
			local success, err = pcall(function()
				getgenv().MessagingModule.handleSendUserMessage(data)
			end)

			sendResponse(messageId, success, {
				action = "send_user_message",
				error = not success and err or nil,
			})

			if success then
				print("[BOT_ACTION] Sent user message")
			else
				warn("[BOT_ACTION] Failed to send user message:", err)
			end
		else
			warn("[BOT_ACTION] Messaging module not available")
			sendResponse(messageId, false, {}, "Messaging module not available")
		end
	end,

	get_user_inventory = function(messageId: string, data: any)
		print("[BOT_ACTION] Getting user inventory for player:", data.playerName)
		local tradeModule = getTradeModule()
		if tradeModule and tradeModule.getUserInventoryFromGame then
			local Player = Players:FindFirstChild(data.playerName)
			if Player then
				local inventory = tradeModule.getUserInventoryFromGame(Player)

				-- Convert inventory to the expected format with quantity values
				local formattedInventory = {}
				if inventory and type(inventory) == "table" then
					for itemName, quantity in pairs(inventory) do
						if type(quantity) == "number" then
							formattedInventory[itemName] = quantity
						elseif type(quantity) == "table" and quantity.quantity then
							formattedInventory[itemName] = quantity.quantity
						end
					end
				end

				sendResponse(messageId, true, {
					action = "get_user_inventory",
					inventory = formattedInventory,
					playerName = data.playerName,
				})
			else
				sendResponse(messageId, false, {
					action = "get_user_inventory",
					playerName = data.playerName,
				}, "Player not found: " .. tostring(data.playerName))
			end
		else
			warn("[BOT_ACTION] Trade handler module not available")
			sendResponse(messageId, false, {
				action = "get_user_inventory",
				playerName = data.playerName,
			}, "Trade handler module not available")
		end
	end,

	get_all_players = function(messageId: string, data: any)
		local players = getgenv().PlayerEventsModule.getAllPlayers()
		sendResponse(messageId, true, {
			action = "get_all_players",
			players = players,
		})
	end,
}

-- Main bot action handler
local function handleBotAction(action: BotAction, messageId: string, data: any)
	print("[BOT_ACTION] Executing action:", action)
	print("[BOT_ACTION] Message ID (WebSocket):", messageId)

	local handler = actionHandlers[action]
	if handler then
		task.spawn(function()
			handler(messageId, data)
		end)
	else
		warn("[BOT_ACTION] Unknown action:", action)
		sendResponse(messageId, false, {}, "Unknown action: " .. tostring(action))
	end
end

getgenv().BotActionsModule = {
	handleBotAction = handleBotAction,
}
