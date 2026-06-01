--!strict
-- Centralized Trading Bot - Main Entry Point (Adopt Me)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local VirtualUser = game:GetService("VirtualUser")
local Lighting = game:GetService("Lighting")
local LocalPlayer = Players.LocalPlayer
local botId = LocalPlayer.UserId

-- Environment Configuration
local GameSettings = settings()
local Camera = workspace.CurrentCamera

task.wait(5)

-- Wait for Adopt Me's core module loader to be available
repeat
	task.wait(1)
until ReplicatedStorage:FindFirstChild("Fsys")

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

	print("[BOT] Bot initialization complete!")
end

-- Start bot initialization
initializeBot()



-- Anti-idle (Adopt Me kicks idle clients; see archive/adoptme.lua)
LocalPlayer.Idled:Connect(function()
	VirtualUser:Button2Down(Vector2.zero, Camera.CFrame)
	task.wait(1)
	VirtualUser:Button2Up(Vector2.zero, Camera.CFrame)
end)

-- Performance Optimizations (Execute immediately)
task.spawn(function()
	-- FPS Cap
	setfpscap(30)

	-- Critical rendering optimizations first
	local function applyBasicOptimizations()
		Lighting.GlobalShadows = false
		Lighting.FogEnd = 9e9
		GameSettings.Rendering.QualityLevel = 1

		-- Terrain optimizations
		local Terrain = workspace:FindFirstChildOfClass("Terrain")
		if Terrain then
			Terrain.WaterWaveSize = 0
			Terrain.WaterWaveSpeed = 0
			Terrain.WaterReflectance = 0
			Terrain.WaterTransparency = 0
		end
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
