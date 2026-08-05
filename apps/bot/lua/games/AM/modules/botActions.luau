--!strict
-- Bot Actions Module (Adopt Me) - handles all bot-initiated actions, not just trading
-- Uses clean communication patterns with clear separation between messageId and requestId

local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer
-- Type for allowed bot actions
export type BotAction =
	"cancel_trade"
	| "accept_trade"
	| "decline_trade"
	| "add_items_to_trade"
	| "send_user_message"
	| "send_trade_request"
	| "get_user_inventory"
	| "get_inventory_quantities"
	| "get_all_players"

-- Clean communication types
type MessageId = string -- WebSocket message ID for async communication

-- Helper function to send unified response
local function sendResponse(messageId: string, success: boolean, responseData: any, error: string?)
	-- Empty Luau tables JSON-encode as [] and fail server validation; always include a field.
	if type(responseData) ~= "table" or next(responseData) == nil then
		responseData = { action = "unknown" }
	end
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
				local label = item.name
				for _ = 1, quantity do
					print("[BOT_ACTION] Finding pet for:", label, "qty remaining in line")
					local uniqueId = tradeModule.findOwnPetUniqueId({
						name = item.name,
						category = item.category,
						excludeUniqueIds = usedUniqueIds,
					})

					if not uniqueId then
						errorCount = errorCount + 1
						warn("[BOT_ACTION] No matching pet in inventory:", label, item.name, item.category)
					elseif tradeModule.addItemToOffer(uniqueId) then
						usedUniqueIds[tostring(uniqueId)] = true
						successCount = successCount + 1
					else
						errorCount = errorCount + 1
						warn("[BOT_ACTION] Failed to add item to offer:", label, uniqueId)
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
			sendResponse(messageId, false, { action = "add_items_to_trade" }, "No items provided for add_items_to_trade")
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
			sendResponse(messageId, false, { action = "send_user_message" }, "Messaging module not available")
		end
	end,

	get_user_inventory = function(messageId: string, data: any)
		print("[BOT_ACTION] Getting user inventory for player:", data.playerName)
		local tradeModule = getTradeModule()
		if not tradeModule or not tradeModule.getInventoryItemsForEvent then
			warn("[BOT_ACTION] Trade handler module not available")
			sendResponse(messageId, false, {
				action = "get_user_inventory",
				playerName = data and data.playerName,
			}, "Trade handler module not available")
			return
		end

		local Player = data and data.playerName and Players:FindFirstChild(data.playerName)
		if not Player then
			sendResponse(messageId, false, {
				action = "get_user_inventory",
				playerName = data and data.playerName,
			}, "Player not found: " .. tostring(data and data.playerName))
			return
		end

		local waitSeconds = if Player == LocalPlayer then nil else 2
		local items = tradeModule.getInventoryItemsForEvent(Player, waitSeconds)

		sendResponse(messageId, true, {
			action = "get_user_inventory",
			items = items,
			playerName = data.playerName,
		})
	end,

	get_all_players = function(messageId: string, data: any)
		local players = getgenv().PlayerEventsModule.getAllPlayers()
		sendResponse(messageId, true, {
			action = "get_all_players",
			players = players,
		})
	end,

	get_inventory_quantities = function(messageId: string, data: any)
		if not data or not data.items or type(data.items) ~= "table" then
			sendResponse(messageId, false, { action = "get_inventory_quantities" }, "No items provided")
			return
		end

		local tradeModule = getTradeModule()
		if not tradeModule or not tradeModule.getInventoryQuantitiesForItems then
			sendResponse(
				messageId,
				false,
				{ action = "get_inventory_quantities" },
				"Trade handler module not available"
			)
			return
		end

		local success, result = pcall(function()
			return tradeModule.getInventoryQuantitiesForItems(data.items)
		end)

		if success then
			sendResponse(messageId, true, {
				action = "get_inventory_quantities",
				quantities = result,
			})
		else
			sendResponse(messageId, false, {
				action = "get_inventory_quantities",
			}, tostring(result))
		end
	end,

	send_trade_request = function(messageId: string, data: any)
		local playerName = data and data.playerName

		if type(playerName) ~= "string" or playerName == "" then
			sendResponse(messageId, false, { action = "send_trade_request" }, "Player name is required")
			return
		end

		if getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.sendTradeRequest then
			local success, err = pcall(function()
				local wasSent = getgenv().TradeHandlerModule.sendTradeRequest(playerName)
				if not wasSent then
					error(
						"Player not found or character not spawned (still loading): "
							.. tostring(playerName)
					)
				end
			end)

			sendResponse(messageId, success, {
				action = "send_trade_request",
				playerName = playerName,
				error = not success and err or nil,
			}, not success and tostring(err) or nil)
		else
			sendResponse(
				messageId,
				false,
				{ action = "send_trade_request", playerName = playerName },
				"Trade handler module not available"
			)
		end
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
		sendResponse(messageId, false, { action = tostring(action) }, "Unknown action: " .. tostring(action))
	end
end

getgenv().BotActionsModule = {
	handleBotAction = handleBotAction,
}
