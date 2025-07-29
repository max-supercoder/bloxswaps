--!strict
-- WebSocket Module for Bot Communication

local HttpService = game:GetService("HttpService")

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
		print("[WS] Invalid message received")
		return
	end

	-- Optimized JSON decoding with better error handling
	local success, msgData = pcall(HttpService.JSONDecode, HttpService, msg)
	if not success then
		print("[WS] Failed to decode message: " .. tostring(msgData))
		return
	end

	-- Validate message structure
	if not msgData or type(msgData) ~= "table" then
		print("[WS] Invalid message structure")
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
		print("[WS] Received bot action:", msgData.action)
		if getgenv().BotActionsModule and getgenv().BotActionsModule.handleBotAction then
			print("[WS] Received bot action:", msgData.action)
			return getgenv().BotActionsModule.handleBotAction(msgData.action, msgData.data)
		end
		return
	end

	print("[WS] Received message:", msgData.type)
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
		print("[WS] Send failed: " .. tostring(error))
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

local function setBot()
	sendWSMessage("set_bot", {
		id = tostring(getgenv().botId),
		authToken = getgenv().SocketConfig.authToken,
	}, function(response)
		if response and response.success then
			getgenv().SocketConfig.isAuthenticated = true
		else
			print("[WS] Authentication failed")
		end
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
		print("[WS] Failed to connect, retrying in 10 seconds")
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

	-- Set up close handler
	ws.OnClose:Connect(function()
		getgenv().SocketConfig.isConnected = false
		getgenv().SocketConfig.isAuthenticated = false

		-- Reconnect after delay
		task.delay(10, connectWebSocket)
	end)

	-- Send authentication with callback
	task.wait(1)
	print("Sending authentication")

	setBot()
end

-- Export functions
getgenv().WebSocketModule = {
	sendWSMessage = sendWSMessage,
	connectWebSocket = connectWebSocket,
	handleWebSocketMessage = handleWebSocketMessage,
}
