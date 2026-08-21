--!strict
-- Bot Actions Module (handles all bot-initiated actions, not just trading)
-- Updated to use clean communication patterns with clear separation between messageId and requestId

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local GetTradeStatus = Trade:WaitForChild("GetTradeStatus")
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local OfferItem = Trade:WaitForChild("OfferItem")

-- Type for allowed bot actions
export type BotAction =
	"cancel_trade"
	| "accept_trade"
	| "add_items_to_trade"
	| "send_user_message"
	| "get_user_inventory"
	| "get_user_game_data"
	| "update_item_details"
	| "send_trade_request"
	| "get_inventory_quantities"
	| "delete_settlement"

-- Clean communication types
type MessageId = string -- WebSocket message ID for async communication

-- Helper function to send unified response
local function sendResponse(messageId: string, success: boolean, responseData: any, error: string?)
	-- Use messageId for WebSocket async communication
	if messageId then
		local response = {
			botId = tostring(getgenv().botId),
			success = success,
			data = responseData,
		}
		if error then
			response.error = error
		end
		-- Use the original messageId for response tracking
		response.messageId = messageId
		getgenv().WebSocketModule.sendWSMessage("bot_action_response", response)
	end
end

-- Helper function to execute trade action
local function executeTradeAction(actionName: string, tradeFunction: () -> ()): (boolean, string?)
	local success, err = pcall(tradeFunction)

	if not success and getgenv().WebSocketModule then
		getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] Failed to " .. actionName .. ":", tostring(err))
	end

	return success, err
end

local function resolvePlayerByUsername(playerName: string?): Player?
	if type(playerName) ~= "string" or playerName == "" then
		return nil
	end

	local normalizedName = string.lower(playerName)

	if string.lower(LocalPlayer.Name) == normalizedName then
		return LocalPlayer
	end

	local directPlayer = Players:FindFirstChild(playerName)
	if directPlayer then
		return directPlayer
	end

	for _, player in ipairs(Players:GetPlayers()) do
		if string.lower(player.Name) == normalizedName then
			return player
		end
	end

	return nil
end

-- Action handlers table
local actionHandlers = {

	cancel_trade = function(messageId: string, data: any)
		local startTime = os.clock()

		local success, err = executeTradeAction("cancel trade", function()
			DeclineTrade:FireServer()
		end)

		-- Verify the trade actually closed; retry if still in a trade
		if success then
			local retriedClose = false
			for attempt = 1, 3 do
				task.wait(0.3)
				local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
				-- Only break when confirmed closed (ok + no active Player1).
				-- A failed pcall is indeterminate — keep retrying rather than assuming closed.
				if ok and (not tradeState or not tradeState.Player1) then break end
				retriedClose = true
				if getgenv().WebSocketModule then
					getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] cancel_trade: trade still open after decline, retrying (" .. attempt .. "/3)")
				end
				pcall(function() DeclineTrade:FireServer() end)
			end
			if retriedClose then
				local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
				if ok and tradeState and tradeState.Player1 then
					success = false
					err = "Trade window still open after 3 retries"
				end
			end
		end

		local executionTime = os.clock() - startTime

		sendResponse(messageId, success, {
			action = "cancel_trade",
			error = not success and err or nil,
			executionTime = executionTime,
		})
	end,

	accept_trade = function(messageId: string, data: any)
		local success, err = executeTradeAction("accept trade", function()
			-- The FireServer below moves the items irreversibly. writePending is the only durable
			-- witness of that move, so anything that stops it from landing must abort the accept.
			if not getgenv().SettlementJournalModule or not getgenv().TradeHandlerModule then
				error("[SETTLEMENT] Journal module not loaded — refusing to accept with no witness")
			end

			local context = getgenv().TradeHandlerModule.getTradeContext()
			getgenv().SettlementJournalModule.writePending(context)

			-- LastOffer is a freshness token the MM2 server rejects once the offer moves on, so read
			-- it last: no yielding filesystem I/O may sit between it and the FireServer that uses it.
			local ok, _, TradeStatus = pcall(function()
				return GetTradeStatus:InvokeServer()
			end)
			if not ok then error("GetTradeStatus failed — refusing to accept without a fresh LastOffer") end

			-- Firing with a nil token is worse than not firing: MM2 ignores the accept, but the
			-- journal already holds a pending entry claiming we tried.
			local lastOffer = TradeStatus and TradeStatus.LastOffer
			if lastOffer == nil then error("GetTradeStatus returned no LastOffer — refusing to accept") end

			AcceptTrade:FireServer(game.PlaceId * 3, lastOffer)
		end)

		-- accept_trade is dispatched fire-and-forget (no messageId), so sendResponse below is a
		-- no-op — an aborted accept only reaches the backend as a log.
		if not success and getgenv().WebSocketModule then
			getgenv().WebSocketModule.logEvent("error", "[BOT_ACTION] accept_trade aborted, items NOT moved: " .. tostring(err))
		end

		sendResponse(messageId, success, {
			action = "accept_trade",
			error = not success and err or nil,
		})
	end,

	decline_trade = function(messageId: string, data: any)
		local targetUserId = data and data.targetUserId or nil
		local success, err = executeTradeAction("decline trade", function()
			DeclineTrade:FireServer()
		end)

		-- Verify the trade actually closed; retry if still trading the same user
		if success and targetUserId then
			local stuckWithTarget = false
			for attempt = 1, 3 do
				task.wait(0.3)
				local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
				if not ok or not tradeState or not tradeState.Player1 then break end
				local otherPlayer = tradeState.Player1.Player.UserId == LocalPlayer.UserId
					and tradeState.Player2 or tradeState.Player1
				if otherPlayer.Player.UserId ~= targetUserId then break end
				stuckWithTarget = true
				if getgenv().WebSocketModule then
					getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] decline_trade: still in trade with target user, retrying (" .. attempt .. "/3)")
				end
				pcall(function() DeclineTrade:FireServer() end)
			end
			if stuckWithTarget then
				-- Check one final time after last retry
				local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
				if ok and tradeState and tradeState.Player1 then
					local otherPlayer = tradeState.Player1.Player.UserId == LocalPlayer.UserId
						and tradeState.Player2 or tradeState.Player1
					if otherPlayer.Player.UserId == targetUserId then
						success = false
						err = "Trade window still open with target user after 3 retries"
					end
				end
			end
		end

		sendResponse(messageId, success, {
			action = "decline_trade",
			error = not success and err or nil,
		})
	end,

	add_items_to_trade = function(messageId: string, data: any)
		if data and data.items then
			local successCount = 0
			local errorCount = 0

			for _, item in ipairs(data.items) do
				local itemName = item.name
				local category = item.category
				local quantity = item.quantity
				for _ = 1, quantity do
					local success, err = pcall(function()
						OfferItem:FireServer(itemName, category)
					end)
					if success then
						successCount = successCount + 1
					else
						errorCount = errorCount + 1
						if getgenv().WebSocketModule then
							getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] Failed to add item:", itemName, tostring(err))
						end
					end
				end
			end

			sendResponse(messageId, errorCount == 0, {
				action = "add_items_to_trade",
				itemsAdded = successCount,
				itemsFailed = errorCount,
				totalItems = successCount + errorCount,
			})

			if errorCount > 0 and getgenv().WebSocketModule then
				getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] add_items_to_trade: " .. errorCount .. " failed, " .. successCount .. " succeeded")
			end
		else
			if getgenv().WebSocketModule then getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] No items provided for add_items_to_trade") end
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

			if not success and getgenv().WebSocketModule then
				getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] Failed to send user message:", tostring(err))
			end
		else
			if getgenv().WebSocketModule then getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] Messaging module not available") end
			sendResponse(messageId, false, {}, "Messaging module not available")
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
					error("Player not found: " .. tostring(playerName))
				end
			end)

			sendResponse(messageId, success, {
				action = "send_trade_request",
				playerName = playerName,
				error = not success and err or nil,
			}, not success and err or nil)
		else
			sendResponse(
				messageId,
				false,
				{ action = "send_trade_request", playerName = playerName },
				"Trade handler module not available"
			)
		end
	end,

	get_user_inventory = function(messageId: string, data: any)
		if not getgenv().TradeHandlerModule or not getgenv().TradeHandlerModule.getUserInventoryFromGame then
			sendResponse(messageId, false, { action = "get_user_inventory", playerName = data.playerName }, "Trade handler module not available")
			return
		end

		local Player = resolvePlayerByUsername(data.playerName)
		if not Player then
			sendResponse(messageId, false, { action = "get_user_inventory", playerName = data.playerName }, "Player not found by username: " .. tostring(data.playerName))
			return
		end

		if Player:GetAttribute("ClientLoaded") ~= true then
			local WAIT_TIME = 30
			local waitStart = tick()
			while Player:GetAttribute("ClientLoaded") ~= true and (tick() - waitStart) < WAIT_TIME do
				task.wait(0.2)
			end
			if Player:GetAttribute("ClientLoaded") ~= true then
				sendResponse(messageId, false, { action = "get_user_inventory", playerName = data.playerName }, "Player failed to load within 30 seconds")
				return
			end
		end

		local inventory = getgenv().TradeHandlerModule.getUserInventoryFromGame(Player)
		sendResponse(messageId, true, { action = "get_user_inventory", items = inventory, playerName = data.playerName })
	end,

	get_inventory_quantities = function(messageId: string, data: any)
		if not data or not data.items or type(data.items) ~= "table" then
			sendResponse(messageId, false, { action = "get_inventory_quantities" }, "No items provided")
			return
		end

		local success, result = pcall(function()
			-- Reuse tradeHandler's inventory snapshot (same normalization, no drift)
			local snapshot = getgenv().TradeHandlerModule.getUserInventoryFromGame(LocalPlayer)
			if not snapshot then error("Failed to fetch bot inventory") end

			-- Index snapshot entries by name:category for fast lookup
			local byKey: { [string]: number } = {}
			for _, entry in ipairs(snapshot) do
				local key = entry.inGameName .. ":" .. entry.type
				byKey[key] = (byKey[key] or 0) + entry.quantity
			end

			-- Return quantities for only the requested items
			local quantities: { [string]: number } = {}
			for _, item in ipairs(data.items) do
				local key = item.name .. ":" .. item.category
				quantities[key] = byKey[key] or 0
			end

			return quantities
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

	-- The backend names the entry by kind, because a trade and a transfer with the same numeric
	-- id are two different files on disk.
	delete_settlement = function(messageId: string, data: any)
		local kind = data and data.kind or "trade"
		local id = kind == "transfer" and data and data.transferId or data and data.botTradeId
		if type(id) ~= "number" then
			sendResponse(messageId, false, { action = "delete_settlement" }, "No settlement id provided")
			return
		end

		if not getgenv().SettlementJournalModule then
			sendResponse(messageId, false, { action = "delete_settlement", kind = kind, id = id }, "Settlement journal module not available")
			return
		end

		local success, err = pcall(function()
			getgenv().SettlementJournalModule.deleteEntry({ kind = kind, id = id })
		end)

		if success then
			sendResponse(messageId, true, {
				action = "delete_settlement",
				kind = kind,
				id = id,
			})
		else
			sendResponse(messageId, false, {
				action = "delete_settlement",
				kind = kind,
				id = id,
			}, tostring(err))
		end
	end,

	get_all_players = function(messageId: string, data: any)
		local players = getgenv().PlayerEventsModule.getAllPlayers()
		sendResponse(messageId, true, {
			action = "get_all_players",
			players = players,
		})
	end,

	update_item_details = function(messageId: string, data: any)
		local itemsTable = {}
		local petsTable = {}

		local itemsSuccess, itemsModule = pcall(function()
			local db = ReplicatedStorage:FindFirstChild("Database")
			if db and db:FindFirstChild("Sync") and db.Sync:FindFirstChild("Item") then
				local itemModule = db.Sync.Item
				if itemModule and itemModule:IsA("ModuleScript") then
					return require(itemModule)
				end
			end
			return nil
		end)

		if itemsSuccess and itemsModule ~= nil then
			itemsTable = itemsModule
		end

		local petsSuccess, petsModule = pcall(function()
			local db = ReplicatedStorage:FindFirstChild("Database")
			if db and db:FindFirstChild("Sync") and db.Sync:FindFirstChild("Pets") then
				local petModule = db.Sync.Pets
				if petModule and petModule:IsA("ModuleScript") then
					local pets = require(petModule)
					-- replace all the types to "Pets"
					local newPets = {}
					for k, v in pairs(pets) do
						newPets[k] = {}
						for k2, v2 in pairs(v) do
							newPets[k][k2] = v2
						end
						-- Always set ItemType to "Pet" (even if it didn't exist)
						newPets[k]["ItemType"] = "Pet"
					end
					return newPets
				end
			end
		end)

		if petsSuccess and petsModule ~= nil then
			petsTable = petsModule
		end

		-- Concatenate item and pet tables
		local function concatTables(t1, t2)
			local res = {}
			for k, v in pairs(t1) do
				res[k] = v
			end
			for k, v in pairs(t2) do
				res[k] = v
			end
			return res
		end

		local itemData = concatTables(itemsTable, petsTable)

		local formattedItems = {}
		local count = 0

		for inGameName, itemInfo in pairs(itemData) do
			local itemType = itemInfo and itemInfo.ItemType
			if itemType then
				local displayName = itemInfo.ItemName or itemInfo.Name
				local imageStr = tostring(itemInfo.Image)
				local assetId = string.match(imageStr, "%d+$") or ""
				local rarity = itemInfo.Rarity == "Classic" and "VINTAGE" or tostring(itemInfo.Rarity):upper()
				local year = tonumber(itemInfo.Year)
				local chroma = itemInfo.Chroma == true

				formattedItems[inGameName] = {
					displayName = displayName,
					assetId = assetId,
					rarity = rarity,
					type = itemType,
					year = year,
					chroma = chroma,
				}
				count += 1
			else
				-- Unknown item type, skip silently (common for new/untyped items)
			end
		end

		if next(formattedItems) ~= nil then
			getgenv().WebSocketModule.sendWSMessage("update_item_details", { items = formattedItems })
			sendResponse(messageId, true, { action = "update_item_details", itemCount = count })
		else
			sendResponse(messageId, false, { action = "update_item_details", itemCount = 0 }, "No items found")
		end
	end,
}

-- Main bot action handler
local function handleBotAction(action: BotAction, messageId: string, data: any)
	local handler = actionHandlers[action]
	if handler then
		task.spawn(function()
			handler(messageId, data)
		end)
	else
		if getgenv().WebSocketModule then
			getgenv().WebSocketModule.logEvent("warn", "[BOT_ACTION] Unknown action:", tostring(action))
		end
		sendResponse(messageId, false, {}, "Unknown action: " .. tostring(action))
	end
end

getgenv().BotActionsModule = {
	handleBotAction = handleBotAction,
}
