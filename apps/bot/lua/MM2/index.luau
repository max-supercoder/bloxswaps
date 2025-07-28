--!strict

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer
local botId = LocalPlayer.UserId

-- WebSocket types
type WebSocket = {
	OnMessage: RBXScriptSignal,
	OnClose: RBXScriptSignal,
	Close: (self: WebSocket) -> (),
	Send: (self: WebSocket, message: string) -> (),
}

type WebSocketClass = {
	connect: (url: string) -> WebSocket,
}

type SocketConfig = {
	url: string,
	authToken: string,
	ws: WebSocket?,
	isConnected: boolean,
	isAuthenticated: boolean,
	isReconnecting: boolean,
}

-- WebSocket Message Types
type AuthMessage = {
	type: "set_bot",
	id: string,
	authToken: string,
	messageId: string?,
}

type UserMessage = {
	type: "user_status" | "kick_user",
	userId: string,
	source: string?,
	messageId: string?,
}

type TradeMessage = {
	type: "check_trade_status" | "update_trade_status",
	tradeId: string?,
	userId: string?,
	status: string?,
	messageId: string?,
}

type InventoryMessage = {
	type: "update_item_details" | "set_user_inventory" | "get_item_details" | "update_bot_inventory",
	userId: string?,
	kick: string?,
	messageId: string?,
}

type LoggingMessage = {
	type: "bot_log",
	botName: string,
	message: string,
	timestamp: string,
	messageId: string?,
}

type WSMessage = AuthMessage | UserMessage | TradeMessage | InventoryMessage | LoggingMessage

-- WebSocket Response Types
type AuthResponse = {
	success: boolean,
	message: string?,
	messageId: string?,
}

type UserStatusResponse = {
	hasTrade: boolean,
	hasPendingRequest: boolean,
	roles: { string },
	fraud: boolean,
	fraudReason: string,
	messageId: string?,
}

type TradeStatusResponse = {
	decline: boolean,
	messageId: string?,
}

type WSResponse = AuthResponse | UserStatusResponse | TradeStatusResponse

-- Updated Message type to be more flexible
type Message = {
	messageId: string?,
	type: string,
	[string]: any,
}

-- Valid message types that can be sent from bot to server
type WSMessageType =
	"set_bot"
	| "user_status"
	| "kick_user"
	| "check_trade_status"
	| "update_trade_status"
	| "update_item_details"
	| "set_user_inventory"
	| "get_item_details"
	| "update_bot_inventory"
	| "bot_log"

-- Callback function type
type WSCallback = (response: WSResponse) -> ()

-- Send message function type with proper parameters
type SendWSMessageFunction = (
	messageType: WSMessageType,
	data: { [string]: any },
	callback: WSCallback?
) -> (boolean, { message: string }?)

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

local SocketConfig: SocketConfig = getSocketConfig()
-- WebSocket Callbacks system
local WebSocketCallbacks = {}

local WebSocketHandlers = {
	-- Handle request to get item details
	get_item_details = function(_)
		print("get_item_details")
	end,

	update_bot_inventory = function(_)
		print("update_bot_inventory")
	end,
}

getgenv().SocketConfig = SocketConfig

local function handleWebSocketMessage(msg: string)
	-- Early validation
	if not msg or type(msg) ~= "string" or msg == "" then
		print("[WS] Invalid message received")
		return
	end

	-- Optimized JSON decoding with better error handling
	local success, msgData: Message = pcall(HttpService.JSONDecode, HttpService, msg)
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

	-- Get message type for non-callback messages
	local msgType = msgData.messageId
	if not msgType then
		print("[WS] Received message with no type or messageId")
		return
	end

	-- Call appropriate handler for the message type
	if WebSocketHandlers[msgType] then
		return WebSocketHandlers[msgType](msgData)
	end
end

local function sendWSMessage(
	messageType: WSMessageType,
	data: { [string]: any },
	callback: WSCallback?
): (boolean, { message: string }?)
	-- Check connection status with early return
	if not SocketConfig.isConnected or not SocketConfig.ws then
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

	-- Try to send message with retry logic
	local success, error = pcall(function()
		local jsonData = HttpService:JSONEncode(data)
		SocketConfig.ws:Send(jsonData)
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
		id = tostring(botId),
		authToken = SocketConfig.authToken,
	}, function(response)
		if response and response.success then
			SocketConfig.isAuthenticated = true
		else
			print("[WS] Authentication failed")
		end
	end)
end

local function connectWebSocket()
	-- Close existing connection if any
	if SocketConfig.ws then
		pcall(function()
			SocketConfig.ws:Close()
		end)
		SocketConfig.ws = nil
	end

	-- Reset connection states
	SocketConfig.isConnected = false
	SocketConfig.isAuthenticated = false

	-- Create new connection
	local success, ws: WebSocket = pcall(function()
		return WebSocket.connect(SocketConfig.url)
	end)

	if not success or not ws then
		print("[WS] Failed to connect, retrying in 10 seconds")
		task.delay(10, connectWebSocket)
		return
	end

	-- Set connection state
	SocketConfig.isConnected = true
	SocketConfig.ws = ws

	-- Set up message handler
	ws.OnMessage:Connect(function(msg)
		handleWebSocketMessage(msg)
	end)

	-- Set up close handler
	ws.OnClose:Connect(function()
		SocketConfig.isConnected = false
		SocketConfig.isAuthenticated = false

		-- Reconnect after delay
		task.delay(10, connectWebSocket)
	end)

	-- Send authentication with callback
	task.wait(1)
	print("Sending authentication")

	setBot()
end

connectWebSocket()
