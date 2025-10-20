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
		local success, err = executeTradeAction("decline trade", function()
			DeclineTrade:FireServer()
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
			local Player = Players:FindFirstChild(data.playerName)
			if Player then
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

				-- Convert inventory to the expected format with quantity objects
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

	update_item_details = function(messageId: string, data: any)
		local success, weaponModule = pcall(function()
			local module = ReplicatedStorage:FindFirstChild("Database")
			if module and module:FindFirstChild("Sync") and module.Sync:FindFirstChild("Item") then
				local itemModule = module.Sync.Item
				if itemModule and itemModule:IsA("ModuleScript") then
					return require(itemModule)
				end
			end
			return nil
		end)

		local itemData = success and weaponModule or {}

		local formattedItems = {}
		local count = 0

		for inGameName, itemInfo in pairs(itemData) do
			local itemType = itemInfo and itemInfo.ItemType
			if itemType == "Knife" or itemType == "Gun" then
				local displayName = itemInfo.ItemName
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
