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

local function logEvent(level: string, ...: any)
	if not getgenv().SocketConfig or not getgenv().SocketConfig.isConnected then return end
	local n = select("#", ...)
	local args = table.create(n)
	for i = 1, n do
		args[i] = tostring(select(i, ...))
	end
	pcall(sendWSMessage, "debug_log", { level = level, args = args })
end

local function authenticateBot()
	-- Send authentication message
	-- JobId identifies the exact server instance we are sitting in. The backend otherwise has to
	-- infer that from a cookie-backed private-server lookup, which reads nothing when cookies die.
	sendWSMessage("on_connect", {
		id = tostring(getgenv().botId),
		authToken = getgenv().SocketConfig.authToken,
		jobId = tostring(game.JobId),
	})
	getgenv().SocketConfig.isAuthenticated = true

	-- Replay any durable settlement entries the API never recorded (crash, deploy, lost frame)
	if getgenv().SettlementJournalModule then
		getgenv().SettlementJournalModule.scheduleReplay()
	end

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

-- Reconnection tuning
local RECONNECT_BASE_DELAY = 2 -- seconds before the first reconnect attempt
local RECONNECT_MAX_DELAY = 30 -- cap on the exponential backoff
local MAX_RECONNECT_ATTEMPTS = 10 -- after this many consecutive failures, shut down so the API force-relaunches the game
local STABLE_CONNECTION_SECONDS = 60 -- a connection that survives this long is healthy; resets the backoff

local reconnectAttempts = 0
local everConnected = false

-- Forward declarations (connectWebSocket and scheduleReconnect call each other)
local connectWebSocket: () -> ()
local scheduleReconnect: () -> ()

function scheduleReconnect()
	-- Only one pending reconnect at a time — our own Close() below also fires
	-- OnClose, so we must not stack timers for it.
	if getgenv().SocketConfig.isReconnecting then
		return
	end
	getgenv().SocketConfig.isReconnecting = true

	-- Reconnects exhausted — fall back to a hard restart. game:Shutdown is
	-- unreliable from an injected client, but the API's heartbeat + grace window
	-- then force-stops and relaunches the game as the real recovery.
	if reconnectAttempts >= MAX_RECONNECT_ATTEMPTS then
		warn("[WS] Exhausted " .. MAX_RECONNECT_ATTEMPTS .. " reconnect attempts, closing game for clean restart")
		game:Shutdown()
		return
	end

	reconnectAttempts += 1
	local delay = math.min(RECONNECT_BASE_DELAY * 2 ^ (reconnectAttempts - 1), RECONNECT_MAX_DELAY)
	warn("[WS] Reconnecting in " .. delay .. "s (attempt " .. reconnectAttempts .. "/" .. MAX_RECONNECT_ATTEMPTS .. ")")
	task.delay(delay, connectWebSocket)
end

function connectWebSocket()
	getgenv().SocketConfig.isReconnecting = false
	local isReconnect = everConnected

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
		warn("[WS] Failed to connect")
		scheduleReconnect()
		return
	end

	-- Set connection state
	getgenv().SocketConfig.isConnected = true
	getgenv().SocketConfig.ws = ws
	everConnected = true

	-- Set up message handler
	ws.OnMessage:Connect(function(msg)
		handleWebSocketMessage(msg)
	end)

	-- Set up close handler — reconnect the socket instead of killing the game so
	-- the bot keeps its place in the server. game:Shutdown is a last resort once
	-- reconnects are exhausted (see scheduleReconnect).
	ws.OnClose:Connect(function()
		-- Ignore a close from a socket we've already replaced (e.g. our Close() above)
		if getgenv().SocketConfig.ws ~= ws then
			return
		end
		getgenv().SocketConfig.isConnected = false
		getgenv().SocketConfig.isAuthenticated = false

		warn("[WS] Connection lost, attempting reconnect")
		scheduleReconnect()
	end)

	-- Reset the backoff once this connection proves stable
	task.delay(STABLE_CONNECTION_SECONDS, function()
		if getgenv().SocketConfig.ws == ws and getgenv().SocketConfig.isConnected then
			reconnectAttempts = 0
		end
	end)

	-- Authenticate bot after connection
	task.wait(1)
	-- Verbose only: print("[WS] Sending authentication")
	authenticateBot()

	-- Surface the recovery to the API (the drop itself can't be logged — the
	-- socket is already dead by the time OnClose fires).
	if isReconnect then
		logEvent("info", "[WS] Reconnected after connection drop")
	end
end

-- Export functions
getgenv().WebSocketModule = {
	sendWSMessage = sendWSMessage,
	connectWebSocket = connectWebSocket,
	handleWebSocketMessage = handleWebSocketMessage,
	logEvent = logEvent,
}
