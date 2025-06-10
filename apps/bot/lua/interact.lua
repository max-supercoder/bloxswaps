repeat
    task.wait(0.1) -- Added a small delay to prevent tight looping
until game:IsLoaded()

local Players = game:GetService("Players")
local VirtualInputManager = game:GetService("VirtualInputManager")
local LocalPlayer = Players.LocalPlayer
local DeviceSelect = LocalPlayer.PlayerGui:FindFirstChild("DeviceSelect")
local Lighting = game:GetService("Lighting")
local GameSettings = settings()
local Camera = workspace.CurrentCamera
local VirtualUser = game:GetService("VirtualUser")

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

-- Performance Optimizations (Execute immediately)
task.spawn(function()
    -- FPS Cap
    setfpscap(30)
    
    -- Basic rendering and terrain optimizations
    local function applyOptimizations()
        Lighting.GlobalShadows = false
        Lighting.FogEnd = 9e9
        GameSettings.Rendering.QualityLevel = 1

        -- Clear terrain completely
        local Terrain = workspace:FindFirstChildOfClass("Terrain")
        if Terrain then
            Terrain:Clear()
        end
    end

    -- Anchor character to prevent falling
    local function anchorCharacter()
        local player = game.Players.LocalPlayer
        if not player then return end

        local function anchor(character)
            if character then
                local rootPart = character:WaitForChild("HumanoidRootPart", 5) -- Wait up to 5s
                if rootPart then
                    rootPart.Anchored = true
                end
            end
        end
        
        -- Anchor future characters on spawn
        player.CharacterAdded:Connect(anchor)
        
        -- Anchor current character if it exists
        if player.Character then
            anchor(player.Character)
        end
    end

    -- Remove all map elements except the character
    local function removeMapElements()
        local player = game.Players.LocalPlayer
        if not player then return end
        
        local function processChild(child)
            -- Use player.Character to get the most up-to-date character model
            if child ~= player.Character then
                child:Destroy()
            end
        end
        
        -- Process existing children
        for _, child in ipairs(workspace:GetChildren()) do
            processChild(child)
        end
        
        -- Monitor for new children being added to workspace
        workspace.ChildAdded:Connect(processChild)
    end

    -- Run everything
    applyOptimizations()
    anchorCharacter()
    removeMapElements() -- This should be last to ensure character is identified first
end)

-- Anti-idle
LocalPlayer.Idled:Connect(function()
    VirtualUser:Button2Down(Vector2.zero, Camera.CFrame)
    task.wait(1)
    VirtualUser:Button2Up(Vector2.zero, Camera.CFrame)
end)
