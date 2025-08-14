--!strict
-- Player Events Module for Bot - Handles player join/leave events

local Players = game:GetService("Players")

-- Helper function to find player by name
Players.PlayerAdded:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player added:", player.Name)
	getgenv().WebSocketModule.sendWSMessage("player_joined", {
		displayName = player.DisplayName,
		username = player.Name,
		playerId = player.UserId,
	})
end)

Players.PlayerRemoving:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player removing:", player.Name)
	getgenv().WebSocketModule.sendWSMessage("player_left", {
		displayName = player.DisplayName,
		username = player.Name,
		playerId = player.UserId,
	})
end)

type PlayerData = {
	displayName: string,
	username: string,
	userId: number,
	isLoaded: boolean,
	Level: number,
	Prestige: number,
}

local function getAllPlayers()
	local players = {}
	for _, player in ipairs(Players:GetPlayers()) do
		table.insert(players, {
			displayName = player.DisplayName,
			username = player.Name,
			userId = player.UserId,
			isLoaded = player:GetAttribute("ClientLoaded") == true,
			Level = player:GetAttribute("Level"),
			Prestige = player:GetAttribute("Prestige"),
		})
	end
	return players
end

getgenv().PlayerEventsModule = {
	getAllPlayers = getAllPlayers,
}
