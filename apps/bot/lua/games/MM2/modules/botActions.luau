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
	else
		warn("[BOT_ACTION] No messageId found in data:", messageId)
	end
end

-- Helper function to execute trade action
local function executeTradeAction(actionName: string, tradeFunction: () -> ()): (boolean, string?)
	local success, err = pcall(tradeFunction)

	if success then
		print("[BOT_ACTION] " .. actionName .. " successful")
	else
		warn("[BOT_ACTION] Failed to " .. actionName .. ":", err)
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

		local executionTime = os.clock() - startTime

		sendResponse(messageId, success, {
			action = "cancel_trade",
			error = not success and err or nil,
			executionTime = executionTime,
		})
	end,

	accept_trade = function(messageId: string, data: any)
		local success, err = executeTradeAction("accept trade", function()
			local _, TradeStatus = GetTradeStatus:InvokeServer()

			local args = {
				game.PlaceId * 3,
				TradeStatus.LastOffer,
			}
			AcceptTrade:FireServer(unpack(args))
		end)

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
				warn("[BOT_ACTION] decline_trade: still in trade with target user, retrying (" .. attempt .. "/3)")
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
						warn("[BOT_ACTION] Failed to add item:", itemName, err)
					end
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
		print("[BOT_ACTION] Getting user inventory for player:", data.playerName)
		print("[BOT_ACTION] Message ID (WebSocket):", data.messageId)
		print("[BOT_ACTION] Bot ID:", getgenv().botId)
		print(
			"[BOT_ACTION] Trade handler module available:",
			getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.getUserInventoryFromGame
		)
		if getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.getUserInventoryFromGame then
			print("[BOT_ACTION] Trade handler module available, calling getUserInventoryFromGame")
			local Player = resolvePlayerByUsername(data.playerName)
			if Player then
				print("[BOT_ACTION] Resolved inventory player as username:", Player.Name)
				-- Wait for player to be fully loaded with timeout (inspired by mm2.lua)
				print("[BOT_ACTION] Checking if " .. data.playerName .. " is loaded...")

				if Player:GetAttribute("ClientLoaded") ~= true then
					print("[BOT_ACTION] " .. data.playerName .. " not loaded yet, waiting...")

					-- Wait up to 30 seconds for client to load (optimized with faster checks)
					local WAIT_TIME = 30
					local waitStart = tick()
					while Player:GetAttribute("ClientLoaded") ~= true and (tick() - waitStart) < WAIT_TIME do
						task.wait(0.2) -- Reduced from 0.5s to 0.2s for faster response

						-- Early success check - if player loaded, break immediately
						if Player:GetAttribute("ClientLoaded") == true then
							break
						end
					end

					if Player:GetAttribute("ClientLoaded") ~= true then
						print("[BOT_ACTION] " .. data.playerName .. " failed to load within 30 seconds")
						sendResponse(messageId, false, {
							action = "get_user_inventory",
							playerName = data.playerName,
						}, "Player failed to load within 30 seconds")
						return
					end

					print("[BOT_ACTION] " .. data.playerName .. " is now loaded")
				else
					print("[BOT_ACTION] " .. data.playerName .. " is already loaded")
				end

				local inventory = getgenv().TradeHandlerModule.getUserInventoryFromGame(Player)
				print("[BOT_ACTION] Got inventory:", inventory)

				sendResponse(messageId, true, {
					action = "get_user_inventory",
					items = inventory,
					playerName = data.playerName,
				})
			else
				sendResponse(messageId, false, {
					action = "get_user_inventory",
					playerName = data.playerName,
				}, "Player not found by username: " .. tostring(data.playerName))
			end
		else
			warn("[BOT_ACTION] Trade handler module not available")
			sendResponse(messageId, false, {
				action = "get_user_inventory",
				playerName = data.playerName,
			}, "Trade handler module not available")
		end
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
				warn("[BOT_ACTION] Unknown item type:", itemType, "for item:", inGameName)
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
