-- Script to explore the Fsys module and how it's used to access data
-- Wait for the game to load
repeat
    task.wait(0.1)
until game:IsLoaded()

-- Reference to services
local ReplicatedStorage = game:GetService("ReplicatedStorage")

print("Exploring the Fsys module system mentioned in the decompiled code...")

-- First, check if the Fsys module exists
local Fsys = ReplicatedStorage:FindFirstChild("Fsys")
if not Fsys then
    print("Fsys module not found directly in ReplicatedStorage")
    
    -- Try to find it elsewhere
    for _, obj in pairs(ReplicatedStorage:GetDescendants()) do
        if obj.Name == "Fsys" and obj:IsA("ModuleScript") then
            Fsys = obj
            print("Found Fsys module at:", Fsys:GetFullName())
            break
        end
    end
    
    if not Fsys then
        print("Fsys module not found in the game. The code structure might be different.")
        return
    end
end

-- Try to require the Fsys module
local success, FsysModule = pcall(function()
    return require(Fsys)
end)

if not success then
    print("Failed to require Fsys module:", FsysModule)
    return
end

print("Successfully required Fsys module!")
print("Type of Fsys module:", type(FsysModule))

-- Inspect the module
if type(FsysModule) == "table" then
    print("\nExploring Fsys module functions:")
    for name, func in pairs(FsysModule) do
        print("  Function:", name, "- Type:", type(func))
    end
    
    -- Look specifically for the load function as seen in the decompiled code
    if type(FsysModule.load) == "function" then
        print("\nFound the load function mentioned in the decompiled code!")
        
        -- Try to use the load function with different package paths
        print("\nTrying to load various packages:")
        local packagePaths = {
            "package:Promise",
            "package:Inventory",
            "package:InventoryItems",
            "package:Pets",
            "package:PetInventory",
            "package:PlayerData",
            "package:AdminAPI",
            "RouterClient",
            "package:Router"
        }
        
        for _, path in ipairs(packagePaths) do
            print("\nAttempting to load:", path)
            local loadSuccess, module = pcall(function()
                return FsysModule.load(path)
            end)
            
            if loadSuccess then
                print("  Successfully loaded:", path)
                print("  Type:", type(module))
                
                -- If it's a table, check if it contains inventory-related functions
                if type(module) == "table" then
                    print("  Contents:")
                    for key, value in pairs(module) do
                        if type(value) ~= "table" and type(value) ~= "function" then
                            print("    " .. key .. ":", tostring(value))
                        elseif type(value) == "function" then
                            print("    " .. key .. ": [Function]")
                        elseif type(value) == "table" then
                            print("    " .. key .. ": [Table]")
                        end
                    end
                    
                    -- Check for inventory or pet-related functions
                    local inventoryFunctions = {}
                    for key, value in pairs(module) do
                        if type(value) == "function" and (
                            key:lower():find("inventory") or 
                            key:lower():find("item") or 
                            key:lower():find("pet")
                        ) then
                            table.insert(inventoryFunctions, key)
                        end
                    end
                    
                    if #inventoryFunctions > 0 then
                        print("  Found potential inventory functions:", table.concat(inventoryFunctions, ", "))
                        
                        -- Try calling these functions
                        for _, funcName in ipairs(inventoryFunctions) do
                            print("    Trying to call", funcName, "...")
                            local callSuccess, result = pcall(function()
                                return module[funcName]()
                            end)
                            
                            if callSuccess then
                                print("    Successfully called! Result type:", type(result))
                            else
                                print("    Failed to call:", result)
                            end
                        end
                    end
                end
            else
                print("  Failed to load:", module)
            end
        end
    end
    
    -- Attempt to find the RouterClient that was also mentioned in the decompiled code
    print("\nLooking for RouterClient...")
    
    local routerSuccess, RouterClient = pcall(function()
        return FsysModule.load("RouterClient")
    end)
    
    if routerSuccess and RouterClient then
        print("RouterClient loaded successfully!")
        
        -- Check if it has a get method
        if type(RouterClient.get) == "function" then
            print("Found the get method on RouterClient!")
            
            -- Try to use it to get inventory data (without admin access)
            local inventoryPaths = {
                "Inventory/GetItems",
                "Inventory/GetPlayerItems",
                "PlayerInventory/GetItems",
                "PlayerData/GetInventory",
                "Pets/GetPlayerPets",
                "Player/GetInventory",
                "Player/GetItems"
            }
            
            for _, path in ipairs(inventoryPaths) do
                print("\nTrying to get:", path)
                local getSuccess, remoteObj = pcall(function()
                    return RouterClient.get(path)
                end)
                
                if getSuccess and remoteObj then
                    print("  Successfully got remote for:", path)
                    
                    -- Try to invoke it
                    local invokeSuccess, result = pcall(function()
                        return remoteObj:InvokeServer()
                    end)
                    
                    if invokeSuccess then
                        print("  Successfully invoked! Result type:", type(result))
                        if type(result) == "table" then
                            print("  Table content summary:")
                            local keyCount = 0
                            for k, v in pairs(result) do
                                keyCount = keyCount + 1
                                if keyCount <= 5 then
                                    print("    ", k, ":", type(v))
                                end
                            end
                            if keyCount > 5 then
                                print("    ... and", keyCount - 5, "more entries")
                            end
                        end
                    else
                        print("  Failed to invoke:", result)
                    end
                else
                    print("  Failed to get remote for:", path)
                end
            end
        end
    else
        print("Failed to load RouterClient:", RouterClient)
    end
else
    print("Fsys module is not a table, it's a", type(FsysModule))
end

print("\nScript completed - Fsys module exploration finished.") 