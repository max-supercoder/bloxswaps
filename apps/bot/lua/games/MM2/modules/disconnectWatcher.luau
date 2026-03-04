--!strict
-- Disconnect Modal Watcher Module
-- Watches for Roblox disconnect/kick modals and notifies the Node.js server

local CoreGui = game:GetService("CoreGui")
local Players = game:GetService("Players")
local player = Players.LocalPlayer

local DisconnectWatcher = {}

local watcherActive = false
local lastSignature: string? = nil

local BODY_KEYWORDS = {
	"error code",
	"been kicked",
	"moderation message",
	"same account launched",
	"experience has shut down",
	"connection error",
	"reconnect",
	"invalid position",
}

local function normalize(t: any): string
	return tostring(t or ""):gsub("%s+", " "):gsub("^%s+", ""):gsub("%s+$", ""):lower()
end

local function isVisible(obj: Instance): boolean
	local cur: Instance? = obj
	while cur do
		if cur:IsA("GuiObject") and not (cur :: GuiObject).Visible then
			return false
		end
		if cur:IsA("LayerCollector") then
			local ok, en = pcall(function()
				return (cur :: LayerCollector).Enabled
			end)
			if ok and en == false then
				return false
			end
		end
		cur = cur.Parent
	end
	return true
end

local function readText(obj: Instance?): string
	if not obj then
		return ""
	end
	if not (obj:IsA("TextLabel") or obj:IsA("TextButton") or obj:IsA("TextBox")) then
		return ""
	end
	local ok, ct = pcall(function()
		return (obj :: TextLabel).ContentText
	end)
	return normalize(ok and ct or (obj :: TextLabel).Text)
end

local function scanRoot(root: Instance?): { title: string, body: string, signature: string }?
	if not root then
		return nil
	end
	local has_leave = false
	local title = ""
	local body = ""
	local details: { string } = {}

	for _, desc in ipairs(root:GetDescendants()) do
		local text = readText(desc)
		if text == "" or not isVisible(desc) then
			continue
		end
		if text == "leave" or text == "reconnect" then
			has_leave = true
		end
		if text:find("disconnected", 1, true) and title == "" then
			title = text
		end
		for _, kw in ipairs(BODY_KEYWORDS) do
			if text:find(kw, 1, true) and body == "" then
				body = text
			end
		end
		if #details < 5 then
			table.insert(details, text)
		end
	end

	if not (has_leave and (title ~= "" or body ~= "")) then
		return nil
	end
	return { title = title, body = body, signature = table.concat(details, " | ") }
end

local function onDisconnectDetected(match: { title: string, body: string, signature: string })
	local sig = normalize(match.signature)
	if lastSignature == sig then
		return
	end
	lastSignature = sig

	print("[DISCONNECT_WATCHER] Disconnect modal detected: " .. match.title)

	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("disconnect_modal", {
			reason = "disconnect_modal",
			title = match.title,
			body = match.body,
		})
	end
end

function DisconnectWatcher.start()
	if watcherActive then
		return
	end
	watcherActive = true

	task.spawn(function()
		while watcherActive do
			local match = scanRoot(CoreGui:FindFirstChild("RobloxPromptGui"))
				or scanRoot(CoreGui:FindFirstChild("RobloxGui"))
				or scanRoot(player and player:FindFirstChild("PlayerGui"))

			if match then
				onDisconnectDetected(match)
				task.wait(1)
			else
				task.wait(0.5)
			end
		end
	end)

	print("[DISCONNECT_WATCHER] Started")
end

function DisconnectWatcher.stop()
	watcherActive = false
	print("[DISCONNECT_WATCHER] Stopped")
end

getgenv().DisconnectWatcherModule = DisconnectWatcher
