--!strict
-- Player Events Module for Bot - Handles player join/leave events (Adopt Me)

local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player added:", player.Name)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("player_joined", {
			playerName = player.Name,
			playerId = player.UserId,
		})
	end
end)

Players.PlayerRemoving:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player removing:", player.Name)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("player_left", {
			playerName = player.Name,
			playerId = player.UserId,
		})
	end
end)

type PlayerData = {
	username: string,
	userId: number,
	isLoaded: boolean,
}

local function getAllPlayers()
	local players = {}
	for _, player in ipairs(Players:GetPlayers()) do
		table.insert(players, {
			username = player.Name,
			userId = player.UserId,
			isLoaded = player:GetAttribute("ClientLoaded") == true,
		})
	end
	return players
end

getgenv().PlayerEventsModule = {
	getAllPlayers = getAllPlayers,
}
