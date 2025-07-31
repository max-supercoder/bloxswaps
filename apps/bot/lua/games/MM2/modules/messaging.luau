--!strict
-- Messaging Module for Bot - Handles sending messages to users

local Players = game:GetService("Players")
local TextChatService = game:GetService("TextChatService")
local LocalPlayer = Players.LocalPlayer

-- Helper function to find player by name
local function findPlayerByName(playerName: string): Player?
	for _, player in ipairs(Players:GetPlayers()) do
		if string.lower(player.Name) == playerName or string.lower(player.DisplayName) == playerName then
			return player
		end
	end
	return nil
end

-- Helper function to initialize whisper channel
local function initializeWhisperChannel(targetPlayer: Player, Channels: TextChannel): ()
	local whisperCommand = "/w " .. (targetPlayer.DisplayName or targetPlayer.Name)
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
local function waitForPrivateChannel(
	channelName1: string,
	channelName2: string,
	Channels: any,
	maxAttempts: number?
): any?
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
local function sendToGeneralChat(message: string, Channels: any): ()
	print("[CHAT] Fallback: sending message to RBXGeneral:", message)
	if Channels and Channels:FindFirstChild("RBXGeneral") then
		Channels.RBXGeneral:SendAsync(message)
	else
		TextChatService.TextChannels.RBXGeneral:SendAsync(message)
	end
end

-- Centralized message sending function (message content comes from bot API via WebSocket)
local function sendBotMessage(message: string, playerName: string): string?
	if not message or not playerName then
		warn("[CHAT] No message or player name provided")
		return nil
	end

	-- Ensure player name is always lowercase
	playerName = tostring(playerName):lower()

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

-- Handle bot action for sending user messages
local function handleSendUserMessage(data: any): ()
	if data and data.message and data.playerName then
		sendBotMessage(data.message, data.playerName)
		print("[BOT_ACTION] Sent user message to " .. data.playerName)
	else
		print("[BOT_ACTION] Invalid send_user_message data")
	end
end

-- Export functions
getgenv().MessagingModule = {
	sendBotMessage = sendBotMessage,
	handleSendUserMessage = handleSendUserMessage,
}
