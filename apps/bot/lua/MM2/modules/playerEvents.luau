--!strict
-- Player Events Module for Bot - Handles player join/leave events

local Players = game:GetService("Players")

-- Helper function to find player by name
Players.PlayerAdded:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player added:", player.Name)
	getgenv().WebSocketModule.sendWSMessage("player_joined", {
		playerName = player.Name,
		playerId = player.UserId,
	})
end)

Players.PlayerRemoving:Connect(function(player: Player)
	print("[PLAYER_EVENTS] Player removing:", player.Name)
	getgenv().WebSocketModule.sendWSMessage("player_left", {
		playerName = player.Name,
		playerId = player.UserId,
	})
end)
