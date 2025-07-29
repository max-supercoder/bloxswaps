--!strict
-- Bot Actions Module (handles all bot-initiated actions, not just trading)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local OfferItem = Trade:WaitForChild("OfferItem")

-- Type for allowed bot actions
export type BotAction =
	"complete_trade"
	| "cancel_trade"
	| "add_items_to_trade"
	| "send_user_message"
	| "get_user_inventory"
	| "get_user_game_data"

-- Main bot action handler
local function handleBotAction(action: BotAction, data: any)
	print("[BOT_ACTION] Executing action:", action)

	if action == "complete_trade" then
		-- Completes the trade (accepts it)
		local success, err = pcall(function()
			AcceptTrade:FireServer(game.PlaceId * 2)
		end)
		if success then
			print("[BOT_ACTION] Completed trade")
		else
			warn("[BOT_ACTION] Failed to complete trade:", err)
		end
	elseif action == "cancel_trade" then
		-- Cancels/declines the trade
		local success, err = pcall(function()
			DeclineTrade:FireServer()
		end)
		if success then
			print("[BOT_ACTION] Cancelled trade")
		else
			warn("[BOT_ACTION] Failed to cancel trade:", err)
		end
	elseif action == "add_items_to_trade" then
		-- Adds items to the trade
		if data and data.items then
			for _, item in ipairs(data.items) do
				local itemName = item.name
				local category = item.category
				local quantity = item.quantity
				for _ = 1, quantity do
					local success, err = pcall(function()
						OfferItem:FireServer(itemName, category)
					end)
					if not success then
						warn("[BOT_ACTION] Failed to add item:", itemName, err)
					end
				end
			end
			print("[BOT_ACTION] Added items to trade")
		else
			warn("[BOT_ACTION] No items provided for add_items_to_trade")
		end
	elseif action == "send_user_message" then
		-- Forwards to messaging module
		if getgenv().MessagingModule and getgenv().MessagingModule.handleSendUserMessage then
			getgenv().MessagingModule.handleSendUserMessage(data)
		else
			warn("[BOT_ACTION] Messaging module not available")
		end
	elseif action == "get_user_inventory" then
		-- Forwards to trade handler
		if getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.getUserInventoryFromGame then
			local Player = Players:FindFirstChild(data.playerName)
			if Player then
				local inventory = getgenv().TradeHandlerModule.getUserInventoryFromGame(Player)
				getgenv().WebSocketModule.sendWSMessage("user_inventory", {
					botId = tostring(getgenv().botId),
					inventory = inventory,
				})
			end
		else
			warn("[BOT_ACTION] Trade handler module not available")
		end
	else
		warn("[BOT_ACTION] Unknown action:", action)
	end
end

getgenv().BotActionsModule = {
	handleBotAction = handleBotAction,
}
