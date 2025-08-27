repeat
    task.wait(0.1) -- Added a small delay to prevent tight looping
until game:IsLoaded()

local Players = game:GetService("Players")
local VirtualInputManager = game:GetService("VirtualInputManager")
local LocalPlayer = Players.LocalPlayer
local DeviceSelect = LocalPlayer.PlayerGui:FindFirstChild("DeviceSelect")

local function clickButton(button)
    local buttonCenter = button.AbsolutePosition + button.AbsoluteSize / 2
    VirtualInputManager:SendMouseButtonEvent(buttonCenter.X, buttonCenter.Y + 32, 0, true, game, 1)
    VirtualInputManager:SendMouseButtonEvent(buttonCenter.X, buttonCenter.Y + 32, 0, false, game, 1)
end

-- Wait until the DeviceSelect GUI is enabled
if DeviceSelect then
    repeat
        wait(0.1) -- Check every 0.1 seconds
    until DeviceSelect and DeviceSelect.Enabled
end

if DeviceSelect then
    local TabletChoice = LocalPlayer.PlayerGui.DeviceSelect.Container.Tablet
    clickButton(TabletChoice)
    warn("Tablet choice has been clicked.")
end

wait(2)
