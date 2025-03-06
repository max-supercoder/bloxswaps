-- Script to access inventory data through non-admin routes available to regular players
-- Wait for the game to load
repeat
    task.wait(0.1)
until game:IsLoaded()

-- Reference to services
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

print("Attempting to access inventory data through non-admin methods...")

-- Method 1: Check for client-side inventory data structures
local function checkLocalPlayerForInventory()
    print("\nMethod 1: Checking LocalPlayer for client-side inventory data...")
    
    -- Common property names that might store inventory
    local inventoryProps = {
        "Inventory",
        "inventory",
        "Items",
        "items",
        "Pets",
        "pets",
        "Backpack",
        "backpack",
        "OwnedItems",
        "ownedItems",
        "PetInventory",
        "petInventory"
    }
    
    -- Check if any of these properties exist on the LocalPlayer
    for _, prop in ipairs(inventoryProps) do
        local success, value = pcall(function()
            return LocalPlayer[prop]
        end)
        
        if success and value then
            print("  Found property:", prop)
            
            if type(value) == "table" then
                print("  It's a table with", #{} ~= 0 and #value or "non-array", "items")
                return value
            elseif type(value) == "function" then
                print("  It's a function, trying to call it...")
                
                local callSuccess, result = pcall(function()
                    return value()
                end)
                
                if callSuccess and result then
                    print("  Function returned data!")
                    return result
                end
            elseif type(value) == "userdata" then
                print("  It's a userdata (object), exploring properties...")
                
                -- Try to get children if it's an instance
                if typeof(value) == "Instance" then
                    print("  Instance type:", value.ClassName)
                    
                    if value:IsA("Folder") or value:IsA("Configuration") then
                        print("  Contains", #value:GetChildren(), "children")
                        return value
                    end
                end
            end
        end
    end
    
    -- Check if the LocalPlayer has any interesting child objects
    print("  Checking LocalPlayer's children...")
    for _, child in pairs(LocalPlayer:GetChildren()) do
        if child.Name:lower():find("inventory") or 
           child.Name:lower():find("item") or 
           child.Name:lower():find("pet") or
           child.Name:lower():find("backpack") then
            print("  Found interesting child:", child.Name, "(" .. child.ClassName .. ")")
            return child
        end
    end
    
    return nil
end

-- Method 2: Check for public inventory data services or modules
local function checkPublicInventoryServices()
    print("\nMethod 2: Checking for public inventory services or modules...")
    
    -- Common locations for inventory services
    local potentialServices = {
        ReplicatedStorage:FindFirstChild("InventoryService"),
        ReplicatedStorage:FindFirstChild("ItemService"),
        ReplicatedStorage:FindFirstChild("PetService"),
        ReplicatedStorage:FindFirstChild("PlayerData"),
        ReplicatedStorage:FindFirstChild("DataService")
    }
    
    for _, service in ipairs(potentialServices) do
        if service then
            print("  Found potential service:", service.Name, "(" .. service.ClassName .. ")")
            
            -- If it's a ModuleScript, try to require it
            if service:IsA("ModuleScript") then
                print("  Attempting to require the module...")
                
                local success, module = pcall(function()
                    return require(service)
                end)
                
                if success and type(module) == "table" then
                    print("  Successfully required the module")
                    
                    -- Look for get inventory functions
                    for funcName, func in pairs(module) do
                        if type(func) == "function" and (
                            string.lower(funcName):find("get") and (
                                string.lower(funcName):find("inventory") or
                                string.lower(funcName):find("item") or
                                string.lower(funcName):find("pet")
                            )
                        ) then
                            print("  Found potential inventory function:", funcName)
                            
                            -- Try to call the function
                            local callSuccess, result = pcall(function()
                                return func(LocalPlayer)
                            end)
                            
                            if callSuccess and result then
                                print("  Successfully called the function!")
                                return result
                            else
                                -- Try without parameters
                                local callSuccess2, result2 = pcall(function()
                                    return func()
                                end)
                                
                                if callSuccess2 and result2 then
                                    print("  Successfully called the function with no parameters!")
                                    return result2
                                end
                            end
                        end
                    end
                end
            elseif service:IsA("Folder") or service:IsA("Configuration") then
                -- It might contain RemoteFunction or RemoteEvent objects
                for _, child in pairs(service:GetDescendants()) do
                    if (child:IsA("RemoteFunction") or child:IsA("RemoteEvent")) and (
                        child.Name:lower():find("get") or
                        child.Name:lower():find("inventory") or
                        child.Name:lower():find("item") or
                        child.Name:lower():find("pet")
                    ) then
                        print("  Found potential remote:", child:GetFullName())
                        
                        -- If it's a RemoteFunction, try to invoke it
                        if child:IsA("RemoteFunction") then
                            print("  Attempting to invoke the remote...")
                            
                            local callSuccess, result = pcall(function()
                                return child:InvokeServer()
                            end)
                            
                            if callSuccess and result then
                                print("  Successfully invoked the remote!")
                                return result
                            end
                        end
                    end
                end
            end
        end
    end
    
    return nil
end

-- Method 3: Check for player data api in common locations
local function checkPlayerDataApi()
    print("\nMethod 3: Checking for player data API in common locations...")
    
    local Fsys = require(ReplicatedStorage.Fsys)
    
    -- Try to load player data modules
    local playerDataPaths = {
        "PlayerData",
        "package:PlayerData",
        "package:Data",
        "Data",
        "package:UserData",
        "UserData"
    }
    
    for _, path in ipairs(playerDataPaths) do
        print("  Trying to load:", path)
        
        local success, module = pcall(function()
            return Fsys.load(path)
        end)
        
        if success and type(module) == "table" then
            print("  Successfully loaded:", path)
            
            -- Look for functions that get inventory
            for funcName, func in pairs(module) do
                if type(func) == "function" and (
                    string.lower(funcName):find("get") or
                    string.lower(funcName):find("inventory") or
                    string.lower(funcName):find("items") or
                    string.lower(funcName):find("pets")
                ) then
                    print("  Found potential function:", funcName)
                    
                    -- Try to call the function
                    local callSuccess, result = pcall(function()
                        return func()
                    end)
                    
                    if callSuccess and result then
                        print("  Successfully called the function!")
                        return result
                    end
                end
            end
        end
    end
    
    -- If direct loading failed, look for remote events
    local potentialRemotes = {
        ReplicatedStorage:FindFirstChild("GetData"),
        ReplicatedStorage:FindFirstChild("FetchData"),
        ReplicatedStorage:FindFirstChild("GetPlayerData"),
        ReplicatedStorage:FindFirstChild("GetItems"),
        ReplicatedStorage:FindFirstChild("GetInventory"),
        ReplicatedStorage:FindFirstChild("GetPets")
    }
    
    for _, remote in ipairs(potentialRemotes) do
        if remote and (remote:IsA("RemoteFunction") or remote:IsA("RemoteEvent")) then
            print("  Found potential remote:", remote.Name)
            
            -- If it's a RemoteFunction, try to invoke it
            if remote:IsA("RemoteFunction") then
                print("  Attempting to invoke the remote...")
                
                local callSuccess, result = pcall(function()
                    return remote:InvokeServer()
                end)
                
                if callSuccess and result then
                    print("  Successfully invoked the remote!")
                    return result
                end
            end
        end
    end
    
    return nil
end

-- Method 4: Check if game saves inventory to PlayerData (common pattern)
local function checkPlayerDataStorage()
    print("\nMethod 4: Checking if inventory is stored in standard PlayerData locations...")
    
    -- Try to access PlayerData if it exists
    local getSuccess, getData = pcall(function()
        return LocalPlayer:FindFirstChild("PlayerData") or 
               LocalPlayer:FindFirstChild("data") or
               LocalPlayer:FindFirstChild("Data") or
               workspace:FindFirstChild("PlayerData")
    end)
    
    if getSuccess and getData then
        print("  Found PlayerData:", getData:GetFullName())
        
        -- Check if it has inventory-related children
        for _, child in pairs(getData:GetChildren()) do
            if child.Name:lower():find("inventory") or
               child.Name:lower():find("items") or
               child.Name:lower():find("pets") then
                print("  Found potential inventory container:", child.Name)
                return child
            end
        end
        
        -- If no obvious inventory children, return the data object
        return getData
    end
    
    -- Some games might use attributes to store data
    if LocalPlayer:GetAttributes() then
        for attrName, attrValue in pairs(LocalPlayer:GetAttributes()) do
            if attrName:lower():find("inventory") or
               attrName:lower():find("items") or
               attrName:lower():find("pets") then
                print("  Found potential inventory attribute:", attrName)
                return attrValue
            end
        end
    end
    
    return nil
end

-- Method 5: Try to use player profile directly
local function tryDirectPlayerProfile()
    print("\nMethod 5: Trying to access player profile directly...")
    
    -- Check if there's a direct API for profile
    if ReplicatedStorage:FindFirstChild("API") and 
       ReplicatedStorage.API:FindFirstChild("PlayerProfile") and
       ReplicatedStorage.API.PlayerProfile:FindFirstChild("FetchProfile") then
        
        print("  Found PlayerProfile.FetchProfile remote function")
        
        -- Try to invoke it
        local success, profile = pcall(function()
            return ReplicatedStorage.API.PlayerProfile.FetchProfile:InvokeServer()
        end)
        
        if success and profile then
            print("  Successfully fetched player profile!")
            
            -- Look for inventory data
            if type(profile) == "table" then
                for key, value in pairs(profile) do
                    -- Print all top-level keys to help identify inventory
                    print("  Profile contains key:", key, "type:", type(value))
                    
                    -- If key looks related to inventory, return the value
                    if type(key) == "string" and (
                        key:lower():find("inventory") or
                        key:lower():find("items") or
                        key:lower():find("pets") or
                        key:lower():find("backpack") or
                        key:lower():find("owned")
                    ) then
                        print("  Found potential inventory data in profile!")
                        return value
                    end
                end
                
                -- If no obvious inventory key found, return the whole profile
                return profile
            end
        else
            print("  Failed to fetch profile:", profile)
        end
    end
    
    return nil
end

-- Run all methods
local clientResult = checkLocalPlayerForInventory()
local serviceResult = checkPublicInventoryServices()
local dataApiResult = checkPlayerDataApi()
local dataStorageResult = checkPlayerDataStorage()
local profileResult = tryDirectPlayerProfile()

-- Helper function to analyze inventory data
local function analyzeInventoryData(data, source)
    print("\nAnalyzing inventory data from", source)
    
    if not data then
        print("  No data found.")
        return
    end
    
    print("  Data type:", type(data))
    
    if type(data) == "table" then
        local count = 0
        for _ in pairs(data) do
            count = count + 1
        end
        print("  Contains", count, "entries")
        
        -- Print a few samples
        count = 0
        for k, v in pairs(data) do
            count = count + 1
            if count <= 5 then
                if type(v) == "table" then
                    print("\n  Item:", k)
                    for subk, subv in pairs(v) do
                        if type(subv) ~= "table" and type(subv) ~= "function" then
                            print("    " .. subk .. ":", tostring(subv))
                        end
                    end
                else
                    print("  Entry " .. count .. ":", k, "=", tostring(v))
                end
            end
        end
        
        if count > 5 then
            print("  ... and", count - 5, "more entries")
        end
    elseif typeof(data) == "Instance" then
        print("  Instance type:", data.ClassName)
        
        if data:IsA("Folder") or data:IsA("Configuration") or data:IsA("Model") then
            local children = data:GetChildren()
            print("  Contains", #children, "children")
            
            -- Print a few children
            for i = 1, math.min(5, #children) do
                print("  Child " .. i .. ":", children[i].Name, "(" .. children[i].ClassName .. ")")
            end
            
            if #children > 5 then
                print("  ... and", #children - 5, "more children")
            end
        end
    else
        print("  Value:", tostring(data))
    end
end

-- Analyze all results
print("\n=========== RESULTS ANALYSIS ===========")
analyzeInventoryData(clientResult, "LocalPlayer client-side data")
analyzeInventoryData(serviceResult, "Public inventory services")
analyzeInventoryData(dataApiResult, "Player data API")
analyzeInventoryData(dataStorageResult, "PlayerData storage")
analyzeInventoryData(profileResult, "Player profile")

-- Summary
print("\n=========== SUMMARY ===========")
print("Methods attempted:")
print("1. LocalPlayer client-side inventory:", clientResult and "Data found" or "No data found")
print("2. Public inventory services:", serviceResult and "Data found" or "No data found")
print("3. Player data API:", dataApiResult and "Data found" or "No data found")
print("4. PlayerData storage:", dataStorageResult and "Data found" or "No data found")
print("5. Direct player profile:", profileResult and "Data found" or "No data found")
print("===================================")

print("\nRecommendation:")
if clientResult or serviceResult or dataApiResult or dataStorageResult or profileResult then
    print("Found potential inventory data through non-admin methods! Check the analysis above.")
else
    print("None of the standard non-admin methods worked. Try:")
    print("1. Using the general RouterClient exploration script to find other endpoints")
    print("2. Checking if any of the CameraTools or other admin workarounds work")
    print("3. Using Pet-specific functions that might be less restricted")
end

print("\nScript completed - Non-admin inventory access attempts finished.") 