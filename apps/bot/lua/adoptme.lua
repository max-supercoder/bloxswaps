-- Adopt Me Trade Events Testing Script

-- Basic Services
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local API = ReplicatedStorage:WaitForChild("API")
local VirtualUser = game:GetService("VirtualUser") 
local Camera = workspace.CurrentCamera
local LocalPlayer = Players.LocalPlayer
local ClientLoaded = API.Load:WaitForChild("ClientLoadFinished")

local leaveHouse = API:WaitForChild("Housing"):WaitForChild("UnsubscribeFromHouse")

-- player, true or false
local Trade = API:WaitForChild("Trade")
local TradeRequest = Trade:WaitForChild("AcceptOrDeclineTradeRequest")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local ConfirmTrade = Trade:WaitForChild("ConfirmTrade")
-- reqruies item id
local OfferItem = Trade:WaitForChild("AddItemToOffer")
local SendTradeRequest = Trade:WaitForChild("SendTradeRequest")
local AcceptTrade = Trade:WaitForChild("AcceptNegotiation")

local SendPrivateMessage = API:WaitForChild("SendQuickChat")




-- Leaving house
task.spawn(function()
    print("Leaving house...")
    leaveHouse:InvokeServer(LocalPlayer, true)
end)

-- Anti-idle
LocalPlayer.Idled:Connect(function()
	VirtualUser:Button2Down(Vector2.zero, Camera.CFrame)
	task.wait(1)
	VirtualUser:Button2Up(Vector2.zero, Camera.CFrame)
end)
