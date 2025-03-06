-- Simple Inventory Access Script
-- This script attempts to access player inventory items without admin privileges

-- Wait for the game to load
repeat
    task.wait(0.1)
until game:IsLoaded()

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

print("Starting inventory access script...")

-- Function to get player inventory without admin access
local function getPlayerInventory(playerId)
    playerId = playerId or LocalPlayer.UserId
    
    -- Method 1: Try using RouterClient's non-admin routes
    local success, result = pcall(function()
        local Fsys = require(ReplicatedStorage.Fsys)
        local RouterClient = Fsys.load("RouterClient")
        
        -- Try different potential endpoints that might not require admin
        local potentialEndpoints = {
            "PlayerItems/GetInventory",
            "Inventory/GetItems",
            "PlayerData/GetInventory",
            "InventoryAPI/GetPlayerItems",
            "Items/GetOwnedItems",
            "Pets/GetPlayerPets"
        }
        
        for _, endpoint in ipairs(potentialEndpoints) do
            print("Trying endpoint: " .. endpoint)
            local endpointSuccess, endpointResult = pcall(function()
                return RouterClient.get(endpoint):InvokeServer(playerId)
            end)
            
            if endpointSuccess and endpointResult then
                print("Successfully accessed inventory through: " .. endpoint)
                return endpointResult
            end
        end
        
        return nil
    end)
    
    if success and result then
        return result
    end
    
    -- Method 2: Try checking player data directly
    success, result = pcall(function()
        -- Check common locations for inventory data
        local inventoryData = 
            LocalPlayer:FindFirstChild("Inventory") or
            LocalPlayer:FindFirstChild("Items") or
            LocalPlayer:FindFirstChild("Pets") or
            LocalPlayer:FindFirstChild("PlayerData")
            
        if inventoryData then
            return inventoryData
        end
        
        -- Check if there are any remote functions we can use
        for _, obj in pairs(ReplicatedStorage:GetDescendants()) do
            if (obj:IsA("RemoteFunction") or obj:IsA("RemoteEvent")) and
               (obj.Name:lower():find("inventory") or 
                obj.Name:lower():find("items") or
                obj.Name:lower():find("getitem")) then
                
                if obj:IsA("RemoteFunction") then
                    local remoteSuccess, remoteResult = pcall(function()
                        return obj:InvokeServer(playerId)
                    end)
                    
                    if remoteSuccess and remoteResult then
                        print("Successfully accessed inventory through remote: " .. obj:GetFullName())
                        return remoteResult
                    end
                end
            end
        end
        
        return nil
    end)
    
    if success and result then
        return result
    end
    
    -- Method 3: If the game uses Promise pattern like in your original code
    success, result = pcall(function()
        local Fsys = require(ReplicatedStorage.Fsys)
        local Promise = Fsys.load("package:Promise")
        
        -- Try a more direct approach that might work for regular players
        return Promise.try(function()
            local RouterClient = Fsys.load("RouterClient")
            return RouterClient.get("PlayerInventory/GetItems"):InvokeServer(playerId)
        end):expect()
    end)
    
    if success and result then
        return result
    end
    
    return nil
end

-- Function to display inventory items
local function displayInventoryItems(items)
    if not items then
        print("No inventory items found")
        return
    end
    
    print("\n=== Player Inventory Items ===")
    
    if type(items) == "table" then
        local count = 0
        for k, v in pairs(items) do
            count = count + 1
            
            if type(v) == "table" then
                print("Item " .. count .. ": " .. tostring(k))
                for propName, propValue in pairs(v) do
                    if type(propValue) ~= "table" and type(propValue) ~= "function" then
                        print("  " .. propName .. ": " .. tostring(propValue))
                    end
                end
            else
                print("Item " .. count .. ": " .. tostring(k) .. " = " .. tostring(v))
            end
            
            -- Only show first 10 items to avoid clutter
            if count >= 10 then
                print("... and more items (showing first 10 only)")
                break
            end
        end
    elseif typeof(items) == "Instance" then
        print("Inventory is an Instance type: " .. items.ClassName)
        
        if items:IsA("Folder") or items:IsA("Model") then
            local children = items:GetChildren()
            print("Contains " .. #children .. " items")
            
            for i = 1, math.min(10, #children) do
                print("Item " .. i .. ": " .. children[i].Name .. " (" .. children[i].ClassName .. ")")
            end
            
            if #children > 10 then
                print("... and " .. (#children - 10) .. " more items")
            end
        end
    else
        print("Inventory data type: " .. typeof(items))
        print(tostring(items))
    end
end

-- Main execution
local inventory = getPlayerInventory()
displayInventoryItems(inventory)

-- Return the function so it can be used elsewhere
return getPlayerInventory 