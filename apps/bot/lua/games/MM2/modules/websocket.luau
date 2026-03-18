--!strict
-- WebSocket Module for Bot Communication

local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer
local PlayerGui = LocalPlayer.PlayerGui

-- WebSocket types
type WebSocket = {
	OnMessage: RBXScriptSignal,
	OnClose: RBXScriptSignal,
	Close: (self: WebSocket) -> (),
	Send: (self: WebSocket, message: string) -> (),
}

type SocketConfig = {
	url: string,
	authToken: string,
	ws: WebSocket?,
	isConnected: boolean,
	isAuthenticated: boolean,
	isReconnecting: boolean,
}

-- WebSocket Callbacks system
local WebSocketCallbacks = {}

local function handleWebSocketMessage(msg: string)
	-- Early validation
	if not msg or type(msg) ~= "string" or msg == "" then
		return
	end

	-- Optimized JSON decoding with better error handling
	local success, msgData = pcall(HttpService.JSONDecode, HttpService, msg)
	if not success then
		if getgenv().WebSocketModule then
			getgenv().WebSocketModule.logEvent("warn", "[WS] Failed to decode message: " .. tostring(msgData))
		end
		return
	end

	-- Validate message structure
	if not msgData or type(msgData) ~= "table" then
		return
	end

	-- Handle callback responses efficiently
	if msgData.messageId and WebSocketCallbacks[msgData.messageId] then
		local callback = WebSocketCallbacks[msgData.messageId]
		WebSocketCallbacks[msgData.messageId] = nil -- Remove callback after use

		-- Execute callback with error protection
		if callback then
			pcall(callback, msgData)
		end
		return
	end

	-- Handle API commands
	if msgData.type == "bot_action" then
		-- Forward to action handler
		if getgenv().BotActionsModule and getgenv().BotActionsModule.handleBotAction then
			return getgenv().BotActionsModule.handleBotAction(msgData.action, msgData.messageId, msgData.data)
		end
		return
	end

	-- Handle bot state updates
	if msgData.type == "bot_state_update" then
		if getgenv().WebSocketModule and getgenv().WebSocketModule.handleStateUpdate then
			return getgenv().WebSocketModule.handleStateUpdate(msgData)
		end
		return
	end
end

local function sendWSMessage(
	messageType: string,
	data: { [string]: any },
	callback: (response: any) -> ()?
): (boolean, { message: string }?)
	-- Check connection status with early return
	if not getgenv().SocketConfig or not getgenv().SocketConfig.isConnected or not getgenv().SocketConfig.ws then
		if callback then
			callback({ success = false, message = "Not connected" })
		end
		return false, { message = "Not connected" }
	end

	-- Generate unique message ID if callback is provided
	local messageId: string? = nil
	if callback then
		messageId = HttpService:GenerateGUID()
		WebSocketCallbacks[messageId] = callback
		data.messageId = messageId
	end

	-- Add message type to data
	data.type = messageType
	data.botId = tostring(getgenv().botId)

	-- Try to send message with retry logic
	local success, error = pcall(function()
		local jsonData = HttpService:JSONEncode(data)
		getgenv().SocketConfig.ws:Send(jsonData)
	end)

	if not success then
		warn("[WS] Send failed: " .. tostring(error))
		if messageId then
			-- Remove callback if send failed
			WebSocketCallbacks[messageId] = nil
		end
		if callback then
			callback({ success = false, message = error })
		end
	end

	return success
end

local function authenticateBot()
	-- Send authentication message
	sendWSMessage("on_connect", {
		id = tostring(getgenv().botId),
		authToken = getgenv().SocketConfig.authToken,
	})
	getgenv().SocketConfig.isAuthenticated = true
	task.spawn(function()
		local Loading = PlayerGui.Loading
		local DeviceSelect = PlayerGui:FindFirstChild("DeviceSelect", true)
		if DeviceSelect then
			DeviceSelect:Destroy()
		end
		if Loading then
			Loading:Destroy()
		end
		ReplicatedStorage.Remotes.Extras.ChangeLastDevice:FireServer("Tablet")
		ReplicatedStorage.Remotes.Extras.LoadedCompletely:FireServer()
		ReplicatedFirst.ClientLoaded:FireServer("Teleport")
	end)
end

local function connectWebSocket()
	-- Close existing connection if any
	if getgenv().SocketConfig.ws then
		pcall(function()
			getgenv().SocketConfig.ws:Close()
		end)
		getgenv().SocketConfig.ws = nil
	end

	-- Reset connection states
	getgenv().SocketConfig.isConnected = false
	getgenv().SocketConfig.isAuthenticated = false

	-- Create new connection
	local success, ws: WebSocket = pcall(function()
		return WebSocket.connect(getgenv().SocketConfig.url)
	end)

	if not success or not ws then
		warn("[WS] Failed to connect, retrying in 10 seconds")
		task.delay(10, connectWebSocket)
		return
	end

	-- Set connection state
	getgenv().SocketConfig.isConnected = true
	getgenv().SocketConfig.ws = ws

	-- Set up message handler
	ws.OnMessage:Connect(function(msg)
		handleWebSocketMessage(msg)
	end)

	-- Set up close handler — close the game so the bot restarts with clean state
	ws.OnClose:Connect(function()
		getgenv().SocketConfig.isConnected = false
		getgenv().SocketConfig.isAuthenticated = false

		warn("[WS] Connection lost, closing game for clean restart")
		game:Shutdown()
	end)

	-- Authenticate bot after connection
	task.wait(1)
	-- Verbose only: print("[WS] Sending authentication")
	authenticateBot()
end

-- Structured log: always sent regardless of devMode, for high-signal events only
local function logEvent(level: string, ...: any)
	if not getgenv().SocketConfig or not getgenv().SocketConfig.isConnected then return end
	local n = select("#", ...)
	local args = table.create(n)
	for i = 1, n do
		args[i] = tostring(select(i, ...))
	end
	pcall(sendWSMessage, "debug_log", { level = level, args = args })
end

-- Export functions
getgenv().WebSocketModule = {
	sendWSMessage = sendWSMessage,
	connectWebSocket = connectWebSocket,
	handleWebSocketMessage = handleWebSocketMessage,
	logEvent = logEvent,
}
