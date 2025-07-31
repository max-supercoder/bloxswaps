--!strict
-- Centralized Trading Bot - Main Entry Point

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer
local botId = LocalPlayer.UserId

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")

repeat
	task.wait(1)
until getgenv().BotConfig ~= nil

-- Get configuration from global environment (set by the bot server)
local function getSocketConfig()
	local config = getgenv().BotConfig
	return {
		url = config.socketUrl,
		authToken = config.authToken,
		ws = nil,
		isConnected = false,
		isAuthenticated = false,
		isReconnecting = false,
	}
end

-- Initialize global environment
getgenv().botId = botId
getgenv().SocketConfig = getSocketConfig()
local printTable
printTable = function(table, indent)
	indent = indent or 0
	for k, v in pairs(table) do
		if type(v) == "table" then
			print(string.rep(" ", indent) .. k .. ":")
			printTable(v, indent + 2)
		else
			print(string.rep(" ", indent) .. k .. ": " .. tostring(v))
		end
	end
end
getgenv().printTable = printTable

-- Load modules (these will be injected by the bot server)
-- The modules will be loaded and their functions will be available via getgenv()

-- Initialize bot
local function initializeBot()
	print("[BOT] Initializing centralized trading bot...")

	-- Wait for modules to be loaded
	task.wait(2)

	-- Initialize WebSocket connection
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.connectWebSocket()
	else
		print("[BOT] WebSocket module not loaded!")
		return
	end

	-- Wait for WebSocket connection
	task.wait(3)

	-- Initialize trade handlers
	if getgenv().TradeHandlerModule then
		getgenv().TradeHandlerModule.setupTradeHandlers()
		getgenv().TradeHandlerModule.startAutoAcceptLoop()
	else
		print("[BOT] Trade handler module not loaded!")
		return
	end

	-- Initialize messaging module
	if getgenv().MessagingModule then
		print("[BOT] Messaging module loaded successfully")
	else
		print("[BOT] Messaging module not loaded!")
		return
	end

	-- Enable trade requests
	SetRequestsEnabled:FireServer(true)

	print("[BOT] Bot initialization complete!")
end

-- Start bot initialization
initializeBot()
