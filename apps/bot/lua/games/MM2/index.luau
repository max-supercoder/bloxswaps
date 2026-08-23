--!strict
-- Centralized Trading Bot - Main Entry Point

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer
local PlayerGui = LocalPlayer.PlayerGui
local botId = LocalPlayer.UserId
-- Environment Configuration
local GameSettings = settings()
local Lighting = game:GetService("Lighting")


repeat
	task.wait(3)
until PlayerGui and PlayerGui:FindFirstChild("Loading")

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")

repeat
	task.wait(0.5)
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
	task.wait(1)

	-- Install debug hooks (dev only, requires getgenv().devMode = true)
	if getgenv().DebugHooksModule then
		getgenv().DebugHooksModule.installHooks()
	end

	if getconnections then
		for i, v in pairs(getconnections(Players.LocalPlayer.Idled)) do
			v:Disable()
		end
	end

	-- A lobby bot owns the VIP server and the roster; it never trades. The trade
	-- modules are not pushed to it at all, so it must skip the trade bootstrap
	-- rather than treat their absence as a fault, and it must advertise itself as
	-- untradeable so a user cannot open a window on it by mistake.
	local isLobbyBot = getgenv().BotConfig.role == "lobby"

	if isLobbyBot then
		SetRequestsEnabled:FireServer(false)
	else
		if getgenv().TradeHandlerModule then
			getgenv().TradeHandlerModule.setupTradeHandlers()
			getgenv().TradeHandlerModule.startAutoAcceptLoop()
		else
			print("[BOT] Trade handler module not loaded!")
			return
		end

		-- The journal is the only witness of an irreversible item move, and writePending aborts the
		-- accept when it cannot write — so a bot with no executor filesystem must take no trade work.
		if not getgenv().SettlementJournalModule or not getgenv().SettlementJournalModule.isAvailable() then
			print("[BOT] Settlement journal unavailable — refusing to enable trade requests!")
			return
		end
		getgenv().SettlementJournalModule.startReplayLoop()

		-- Enable trade requests
		SetRequestsEnabled:FireServer(true)
	end

	-- Start disconnect modal watcher
	if getgenv().DisconnectWatcherModule then
		getgenv().DisconnectWatcherModule.start()
	else
		print("[BOT] Disconnect watcher module not loaded!")
	end

	print("[BOT] Bot initialization complete!")
end

-- Start bot initialization
initializeBot()

-- Performance Optimizations (Execute immediately)
task.spawn(function()
	-- FPS Cap
	setfpscap(30)

	-- Do NOT disable 3D rendering here (RunService:Set3dRenderingEnabled(false)). It looks like a free
	-- win — the bot trades through RemoteEvents and never reads the viewport — but it LEAKS VRAM, and
	-- the leak grows to fill whatever card it's on: 91% of a 6GB RTX 2060, 96% of a 24GB RTX 4090.
	-- Once the card is full the emulator thrashes, bot actions stop answering within 5s, and trades
	-- stall out into cancellations. Tried twice now; reverted both times.

	-- Critical rendering optimizations first
	local function applyBasicOptimizations()
		Lighting.GlobalShadows = false
		Lighting.FogEnd = 9e9
		GameSettings.Rendering.QualityLevel = 1

		-- Terrain optimizations
		local Terrain = workspace:FindFirstChildOfClass("Terrain")
		Terrain.WaterWaveSize = 0
		Terrain.WaterWaveSpeed = 0
		Terrain.WaterReflectance = 0
		Terrain.WaterTransparency = 0
	end

	-- Batch process existing instances
	local function optimizeInstance(ins)
		if ins:IsA("BasePart") then
			ins.Material = Enum.Material.Plastic
			ins.Reflectance = 0
		elseif ins:IsA("ParticleEmitter") or ins:IsA("Trail") then
			ins.Enabled = false
		end
	end

	-- Apply optimizations in chunks to prevent freezing
	local function batchProcessInstances(instances, batchSize)
		for i = 1, #instances, batchSize do
			local endIndex = math.min(i + batchSize - 1, #instances)
			for j = i, endIndex do
				optimizeInstance(instances[j])
			end
			task.wait() -- Yield after each batch
		end
	end

	-- Immediate optimizations
	applyBasicOptimizations()

	-- Process existing instances in batches
	task.spawn(function()
		local workspaceInstances = workspace:GetDescendants()
		batchProcessInstances(workspaceInstances, 100)

		local lightingInstances = Lighting:GetDescendants()
		for _, ins in ipairs(lightingInstances) do
			if ins:IsA("PostEffect") then
				ins.Enabled = false
			end
		end
	end)

	-- Monitor new instances
	workspace.DescendantAdded:Connect(optimizeInstance)
end)

-- Lobby Mode. Server settings belong to the VIP server's owner, so only the lobby
-- bot sets this; a trade bot firing it would be a remote call it has no authority
-- for, and the setting is already applied by the time it joins.
if getgenv().BotConfig.role == "lobby" then
	task.spawn(function()
		local UpdateServerSetting = ReplicatedStorage.Remotes.Extras.ChangeServerSetting
		UpdateServerSetting:FireServer("LobbyMode", true)
	end)
end
