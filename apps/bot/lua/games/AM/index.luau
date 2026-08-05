--!strict
-- Centralized Trading Bot - Main Entry Point (Adopt Me)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local VirtualUser = game:GetService("VirtualUser")
local Lighting = game:GetService("Lighting")
local LocalPlayer = Players.LocalPlayer
local botId = LocalPlayer.UserId

-- Start auto click play
local function startAutoClickPlay()
	task.spawn(function()
		local startedAt = os.clock()
		local lastClickAt = 0

		local function getCleanText(obj: Instance): string
			if not (obj:IsA("TextLabel") or obj:IsA("TextButton") or obj:IsA("TextBox")) then
				return ""
			end
			local gui = obj :: TextLabel
			local ok, content = pcall(function() return gui.ContentText end)
			local text = if ok and type(content) == "string" and content ~= "" then content else gui.Text
			return string.lower(text:gsub("%s+", " "):gsub("^%s+", ""):gsub("%s+$", ""))
		end

		local function isPlayText(text: string): boolean
			return text == "play" or text == "play!" or text == "play now" or text == "play now!"
		end

		local function isAncestorVisible(obj: Instance): boolean
			local cur: Instance? = obj
			while cur do
				if cur:IsA("GuiObject") and not (cur :: GuiObject).Visible then return false end
				if cur:IsA("LayerCollector") then
					local ok, en = pcall(function() return (cur :: LayerCollector).Enabled end)
					if ok and en == false then return false end
				end
				cur = cur.Parent
			end
			return true
		end

		local function findPlayButton(): GuiButton?
			local playerGui = LocalPlayer:FindFirstChild("PlayerGui")
			if not playerGui then return nil end
			local best: GuiButton? = nil
			for _, obj in ipairs(playerGui:GetDescendants()) do
				if not (obj:IsA("TextLabel") or obj:IsA("TextButton")) then continue end
				if not isPlayText(getCleanText(obj)) then continue end
				if not isAncestorVisible(obj) then continue end
				-- Walk up to find the clickable GuiButton parent
				local cur: Instance? = obj
				while cur and cur ~= playerGui do
					if cur:IsA("GuiButton") then
						local btn = cur :: GuiButton
						if not best or btn.AbsoluteSize.X > best.AbsoluteSize.X then
							best = btn
						end
						break
					end
					cur = cur.Parent
				end
			end
			return best
		end

		local function makeInput(state: Enum.UserInputState, x: number, y: number): any
			return {
				UserInputType = Enum.UserInputType.MouseButton1,
				UserInputState = state,
				KeyCode = Enum.KeyCode.Unknown,
				Position = Vector3.new(x, y, 0),
				Delta = Vector3.zero,
			}
		end

		local function fireAncestors(btn: GuiButton, signal: string, input: any)
			local cur: Instance? = btn
			while cur and cur ~= LocalPlayer do
				if cur:IsA("GuiObject") and (cur :: GuiObject).Visible then
					local gui = cur :: GuiObject
					if typeof(firesignal) == "function" then
						pcall(firesignal, (gui :: any)[signal], input)
					end
					if typeof(getconnections) == "function" then
						for _, conn in pairs(getconnections((gui :: any)[signal])) do
							pcall(function() conn:Fire(input) end)
						end
					end
				end
				cur = cur.Parent
			end
		end

		local function clickButton(btn: GuiButton)
			local pos = btn.AbsolutePosition + btn.AbsoluteSize / 2
			local x, y = pos.X, pos.Y
			local beginInput = makeInput(Enum.UserInputState.Begin, x, y)
			local endInput = makeInput(Enum.UserInputState.End, x, y)

			fireAncestors(btn, "InputBegan", beginInput)
			task.wait(0.05)
			fireAncestors(btn, "InputEnded", endInput)

			if typeof(firesignal) == "function" then
				pcall(firesignal, btn.MouseButton1Down, x, y)
				pcall(firesignal, btn.MouseButton1Up, x, y)
				pcall(firesignal, btn.MouseButton1Click)
				pcall(firesignal, btn.Activated)
			end
			if typeof(getconnections) == "function" then
				for _, conn in pairs(getconnections(btn.MouseButton1Click)) do
					pcall(function() conn:Fire() end)
				end
				for _, conn in pairs(getconnections(btn.Activated)) do
					pcall(function() conn:Fire() end)
				end
			end
		end

		while os.clock() - startedAt < 180 do
			local btn = findPlayButton()
			if btn then
				print("[LOAD_UI] Clicking Play")
				clickButton(btn)
				lastClickAt = os.clock()
				task.wait(2)
			elseif lastClickAt > 0 and os.clock() - lastClickAt > 6 then
				break
			elseif lastClickAt == 0 and os.clock() - startedAt > 60 then
				break
			else
				task.wait(0.5)
			end
		end
	end)
end

startAutoClickPlay()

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
			(ins :: ParticleEmitter).Enabled = false
		elseif ins:IsA("PostEffect") then
			(ins :: PostEffect).Enabled = false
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
