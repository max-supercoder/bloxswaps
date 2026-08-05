--!strict
-- Player Events Module for Bot - Handles player join/leave events (Adopt Me)

local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player added:", player.Name)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("player_joined", {
			username = player.Name,
			displayName = player.DisplayName,
			playerId = player.UserId,
		})
	end
end)

Players.PlayerRemoving:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player removing:", player.Name)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("player_left", {
			username = player.Name,
			displayName = player.DisplayName,
			playerId = player.UserId,
		})
	end
end)

type PlayerData = {
	username: string,
	displayName: string,
	userId: number,
	isLoaded: boolean,
}
-- Returns true when character is in workspace. Waits on CharacterAdded unless wait is false.
local function hasSpawnedCharacter(player: Player, wait: boolean?): boolean
	local character = player.Character
	if character and character.Parent ~= nil then
		return true
	end
	if wait == false then
		return false
	end

	repeat
		if not player.Character then
			player.CharacterAdded:Wait()
		end
		character = player.Character
	until character ~= nil and character.Parent ~= nil

	return true
end

local function getAllPlayers(): { PlayerData }
	local players: { PlayerData } = {}
	for _, player in ipairs(Players:GetPlayers()) do
		table.insert(players, {
			username = player.Name,
			displayName = player.DisplayName,
			userId = player.UserId,
			isLoaded = player:GetAttribute("file_load_status") == "done",
		})
	end
	return players
end

getgenv().PlayerEventsModule = {
	getAllPlayers = getAllPlayers,
	hasSpawnedCharacter = hasSpawnedCharacter,
}
