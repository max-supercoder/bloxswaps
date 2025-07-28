local Players = game:GetService("Players")
local TextChatService = game:GetService("TextChatService")
local LocalPlayer = Players.LocalPlayer

-- Helper function to apply anti-censorship variations to message
local function applyMessageVariations(message)
	local variations = {
		["Hi"] = { "H.i", "Hey", "To", "T.o" },
		["your"] = { "your", "ur", "yr" },
		["has been"] = { "has been", "is", "was" },
		["Please"] = { "Please", "Pls", "Plz" },
		["Thanks"] = { "Thanks", "Thx", "Thank you" },
	}

	-- Get variation keys and shuffle them
	local keys = {}
	for k in pairs(variations) do
		table.insert(keys, k)
	end

	for i = #keys, 2, -1 do
		local j = math.random(i)
		keys[i], keys[j] = keys[j], keys[i]
	end

	-- Apply 1-2 random variations
	local numChanges = math.random(1, 2)
	for i = 1, math.min(numChanges, #keys) do
		local key = keys[i]
		if message:find(key) then
			local options = variations[key]
			local replacement = options[math.random(#options)]
			message = message:gsub(key, replacement, 1)
		end
	end

	return message
end

-- Helper function to find player by name
local function findPlayerByName(playerName)
	for _, player in ipairs(Players:GetPlayers()) do
		if string.lower(player.Name) == playerName or string.lower(player.DisplayName) == playerName then
			return player
		end
	end
	return nil
end

-- Helper function to initialize whisper channel
local function initializeWhisperChannel(targetPlayer, Channels)
	local whisperCommand = "/w " .. targetPlayer.DisplayName or targetPlayer.Name
	print("[CHAT] Initializing private channel for " .. targetPlayer.Name .. " (" .. targetPlayer.UserId .. ") via /w")

	local success, error = pcall(function()
		if Channels:FindFirstChild("RBXGeneral") then
			coroutine.wrap(function()
				Channels.RBXGeneral:SendAsync(whisperCommand)
			end)()
		else
			coroutine.wrap(function()
				TextChatService.TextChannels.RBXGeneral:SendAsync(whisperCommand)
			end)()
		end
	end)

	if not success then
		print("[CHAT] Failed to send whisper command: " .. tostring(error))
	end

	task.wait(0.2)
end

-- Helper function to wait for private channel creation
local function waitForPrivateChannel(channelName1, channelName2, Channels, maxAttempts)
	maxAttempts = maxAttempts or 40

	for i = 1, maxAttempts do
		task.wait(0.1)
		local privateChannel = Channels:FindFirstChild(channelName1) or Channels:FindFirstChild(channelName2)
		if privateChannel then
			return privateChannel
		end
	end

	return nil
end

-- Helper function to send message via general chat
local function sendToGeneralChat(message, Channels)
	print("[CHAT] Fallback: sending message to RBXGeneral:", message)
	if Channels and Channels:FindFirstChild("RBXGeneral") then
		Channels.RBXGeneral:SendAsync(message)
	else
		TextChatService.TextChannels.RBXGeneral:SendAsync(message)
	end
end

-- Centralized message sending function with anti-censorship variations
local function sendBotMessage(messageType, playerName, extraData)
	if not playerName then
		warn("[CHAT] No player name provided for message type: " .. tostring(messageType))
		return
	end

	-- Ensure player name is always lowercase
	playerName = tostring(playerName):lower()

	-- Message templates
	local messageTemplates = {
		inventory_complete = "Hi %s | your inventory import has been completed",
		trade_cancelled = "Hi %s | your trade has been cancelled",
		extra_items = "Hi %s | Please only add the exact items requested in the trade.",
		level_requirement = "Hi %s | Please level up to 10 unlock trade",
		trade_request = "Hi %s | Please send me a trade request until I accept it",
		thank_you = "Hi %s | Thanks you for using BloxSwaps!",
		items_needed = "Hi %s | Items needed: %s",
		missing_items = "Hi %s | You don't have the required items: %s",
		bot_busy = "Hi %s | I'm busy with another trade, please send me a trade request in a few minutes",
		chat_message = "Hi %s | %s",
	}

	local template = messageTemplates[messageType]
	if not template then
		warn("[CHAT] Unknown message type: " .. tostring(messageType))
	end

	-- Apply variations and format message
	local message = applyMessageVariations(template)
	if extraData then
		message = string.format(message, playerName, extraData)
	else
		message = string.format(message, playerName)
	end

	-- Send message asynchronously
	task.spawn(function()
		local success, errorMsg = pcall(function()
			local Channels = TextChatService:FindFirstChild("TextChannels")
			local targetPlayer = findPlayerByName(playerName)

			if not targetPlayer or not Channels then
				sendToGeneralChat(message, Channels)
				return
			end

			local senderId = tostring(LocalPlayer.UserId)
			local targetId = tostring(targetPlayer.UserId)
			local channelName1 = "RBXWhisper:" .. senderId .. "_" .. targetId
			local channelName2 = "RBXWhisper:" .. targetId .. "_" .. senderId

			-- Try to find existing private channel
			local privateChannel = Channels:FindFirstChild(channelName1) or Channels:FindFirstChild(channelName2)

			-- Initialize channel if it doesn't exist
			if not privateChannel then
				initializeWhisperChannel(targetPlayer, Channels)
				privateChannel = waitForPrivateChannel(channelName1, channelName2, Channels)

				if privateChannel then
					print(
						"[CHAT] Private channel for " .. targetPlayer.Name .. " (" .. targetId .. ") is now available."
					)
				else
					print(
						"[CHAT] Private channel for "
							.. targetPlayer.Name
							.. " ("
							.. targetId
							.. ") could not be created."
					)
				end
			end

			-- Send via private channel or fallback to general
			if privateChannel then
				print("[CHAT] Sending private message to " .. targetPlayer.Name .. " (" .. targetId .. "): " .. message)
				coroutine.wrap(function()
					privateChannel:SendAsync(message)
				end)()
			else
				sendToGeneralChat(message, Channels)
			end
		end)

		if not success then
			print("[CHAT] Failed to send message: " .. tostring(errorMsg))
		end
	end)

	return message
end

getgenv().sendBotMessage = sendBotMessage
