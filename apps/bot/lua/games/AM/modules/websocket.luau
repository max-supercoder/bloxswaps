--!strict
-- WebSocket Module for Bot Communication (Adopt Me)

local HttpService = game:GetService("HttpService")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

-- Flush WebSocket sends on Heartbeat (RobloxScript thread). ClientData callbacks cannot call ws:Send.
local outboundQueue: { string } = {}
local flushBound = false

local function ensureOutboundFlush()
	if flushBound then
		return
	end
	flushBound = true
	RunService.Heartbeat:Connect(function()
		if #outboundQueue == 0 then
			return
		end
		local socketConfig = getgenv().SocketConfig
		if not socketConfig or not socketConfig.isConnected or not socketConfig.ws then
			return
		end
		local ws = socketConfig.ws
		while #outboundQueue > 0 do
			local jsonData = table.remove(outboundQueue, 1)
			local ok, err = pcall(function()
				ws:Send(jsonData)
			end)
			if not ok then
				print("[WS] Send failed: " .. tostring(err))
				break
			end
		end
	end)
end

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
		print("[WS] Failed to decode message: " .. tostring(msgData))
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

-- Some executors JSONEncode nested empty tables as [] instead of {}.
local function encodePayloadForServer(payload: { [string]: any }): (boolean, string?)
	local encodeOk, jsonData = pcall(HttpService.JSONEncode, HttpService, payload)
	if not encodeOk then
		return false, jsonData
	end
	jsonData = string.gsub(jsonData, '"userInventory":%[%]', '"userInventory":{}')
	jsonData = string.gsub(jsonData, '"botInventory":%[%]', '"botInventory":{}')
	return true, jsonData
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

	-- Build payload without mutating caller data; send on main thread.
	-- Adopt Me ClientData callbacks run without RobloxScript capability and cannot call WebSocket:Send directly.
	local payload = table.clone(data)
	payload.type = messageType
	payload.botId = tostring(getgenv().botId)
	if messageId then
		payload.messageId = messageId
	end

	local encodeOk, jsonData = encodePayloadForServer(payload)
	if not encodeOk then
		print("[WS] Send failed: " .. tostring(jsonData))
		if messageId then
			WebSocketCallbacks[messageId] = nil
		end
		if callback then
			callback({ success = false, message = jsonData })
		end
		return false
	end

	ensureOutboundFlush()
	table.insert(outboundQueue, jsonData)

	if callback then
		callback({ success = true })
	end

	return true
end

-- Adopt Me specific load completion (leave house + dismiss loading UI)
local function completeGameLoad()
	task.spawn(function()
		local API = ReplicatedStorage:FindFirstChild("API")
		if not API then
			return
		end

		-- Signal that the client has finished loading (Adopt Me bootstraps from this)
		pcall(function()
			local Load = API:FindFirstChild("Load")
			local ClientLoadFinished = Load and Load:FindFirstChild("ClientLoadFinished")
			if ClientLoadFinished then
				ClientLoadFinished:WaitForChild("ClientLoadFinished")
			end
		end)

		-- Leave the personal house so the bot stays in the main world for trading
		-- pcall(function()
		-- 	local Housing = API:FindFirstChild("Housing")
		-- 	local UnsubscribeFromHouse = Housing and Housing:FindFirstChild("UnsubscribeFromHouse")
		-- 	if UnsubscribeFromHouse then
		-- 		UnsubscribeFromHouse:InvokeServer(LocalPlayer, true)
		-- 	end
		-- end)

		print("[WS] Adopt Me load completion done")
	end)
end

local function authenticateBot()
	-- Send authentication message
	sendWSMessage("on_connect", {
		id = tostring(getgenv().botId),
		authToken = getgenv().SocketConfig.authToken,
	})
	getgenv().SocketConfig.isAuthenticated = true

	completeGameLoad()
end

local function startAutoAcceptOnConnect()
	if getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.startAutoAcceptLoop then
		getgenv().TradeHandlerModule.startAutoAcceptLoop()
		
	end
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

	-- Authenticate bot after connection
	task.wait(1)
	print("[WS] Sending authentication")
	authenticateBot()
	startAutoAcceptOnConnect()
end

-- Export functions (preserve handleStateUpdate if tradeHandler registered it first)
local priorWebSocketModule = getgenv().WebSocketModule
getgenv().WebSocketModule = {
	sendWSMessage = sendWSMessage,
	connectWebSocket = connectWebSocket,
	handleWebSocketMessage = handleWebSocketMessage,
	handleStateUpdate = priorWebSocketModule and priorWebSocketModule.handleStateUpdate or nil,
}
