-- Script to explore available RouterClient paths that don't require admin
-- Wait for the game to load
repeat
    task.wait(0.1)
until game:IsLoaded()

-- Reference to services
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

print("Exploring RouterClient paths for non-admin access to inventory...")

-- Load the Fsys module
local success, Fsys = pcall(function()
    return require(ReplicatedStorage.Fsys)
end)

if not success then
    print("Failed to load Fsys module:", Fsys)
    return
end

-- Load the RouterClient
local success2, RouterClient = pcall(function()
    return Fsys.load("RouterClient")
end)

if not success2 then
    print("Failed to load RouterClient:", RouterClient)
    return
end

print("Successfully loaded RouterClient")

-- Function to test a route
local function testRoute(route)
    print("\nTesting route:", route)
    
    local getSuccess, remote = pcall(function()
        return RouterClient.get(route)
    end)
    
    if getSuccess and remote then
        print("  Successfully got remote object")
        
        -- Try with different combinations of parameters
        local paramSets = {
            {name = "No parameters", args = {}},
            {name = "With player ID", args = {LocalPlayer.UserId}},
            {name = "With player object", args = {LocalPlayer}},
            {name = "With 'inventory' string", args = {"inventory"}},
            {name = "With 'all' string", args = {"all"}}
        }
        
        for _, params in ipairs(paramSets) do
            print("  Trying with", params.name, "...")
            local invokeSuccess, result = pcall(function()
                return remote:InvokeServer(unpack(params.args))
            end)
            
            if invokeSuccess then
                print("  Successfully invoked! Result type:", type(result))
                
                if type(result) == "table" then
                    local count = 0
                    for _ in pairs(result) do
                        count = count + 1
                    end
                    print("  Received", count, "items/entries")
                    
                    -- If we have items, return the result and params that worked
                    if count > 0 then
                        return {
                            route = route,
                            params = params.name,
                            result = result,
                            count = count
                        }
                    end
                elseif result ~= nil then
                    print("  Received result:", tostring(result))
                    return {
                        route = route,
                        params = params.name,
                        result = result
                    }
                end
            else
                print("  Failed to invoke:", result)
            end
        end
    else
        print("  Failed to get remote for route")
    end
    
    return nil
end

-- Generate a list of potential inventory/pet routes to test
local routes = {
    -- Player data routes
    "Player/GetData",
    "Player/GetProfile",
    "Player/GetStats",
    "Player/GetInventory",
    "Player/Items",
    "Player/Pets",
    "Player/Characters",
    "Player/Cosmetics",
    
    -- Inventory routes
    "Inventory/GetItems",
    "Inventory/Items",
    "Inventory/List",
    "Inventory/GetAll",
    "Inventory/GetPlayer",
    "Inventory/GetUserItems",
    "Inventory/GetForUser",
    
    -- Pet routes
    "Pets/GetAll",
    "Pets/List",
    "Pets/GetUserPets",
    "Pets/GetOwned",
    "Pets/PlayerPets",
    "Pets/ForUser",
    "Pet/List",
    
    -- Item routes
    "Items/GetAll",
    "Items/List",
    "Items/GetUserItems",
    "Items/GetOwned",
    
    -- Other potential routes
    "GameData/PlayerItems",
    "GameData/Inventory",
    "GameData/Pets",
    "UserData/Inventory",
    "UserData/Items",
    "UserData/Pets",
    "Profile/Inventory",
    "Profile/Items",
    "Profile/Pets",
    
    -- Data routes
    "Data/GetPlayerItems",
    "Data/GetInventory",
    "Data/GetPets",
    
    -- Non-admin API endpoints that might still exist
    "Api/GetInventory",
    "Api/GetPlayerItems",
    "Api/GetUserPets",
    "Api/Inventory",
    "Api/Items",
    "Api/Pets"
}

-- Try each route
local successfulRoutes = {}

for _, route in ipairs(routes) do
    local result = testRoute(route)
    if result then
        print("  ROUTE SUCCESSFUL:", route)
        table.insert(successfulRoutes, result)
    end
end

-- Additional check: Try to find hints of route names from ServerScriptService
print("\nLooking for additional route hints...")

-- Try to load various packages that might contain route information
local potentialPackages = {
    "package:Router",
    "package:Routes",
    "package:API",
    "package:ApiRoutes",
    "package:EndpointConfig",
    "package:ServerRoutes"
}

for _, packagePath in ipairs(potentialPackages) do
    print("Trying to load:", packagePath)
    local loadSuccess, package = pcall(function()
        return Fsys.load(packagePath)
    end)
    
    if loadSuccess and type(package) == "table" then
        print("  Successfully loaded package:", packagePath)
        
        -- Look for route strings or tables
        for key, value in pairs(package) do
            -- If it's a string that looks like a route
            if type(key) == "string" and (
                key:find("/") or
                string.lower(key):find("route") or
                string.lower(key):find("endpoint")
            ) then
                print("  Found potential route key:", key)
                
                -- If the value is a string, it might be the actual route
                if type(value) == "string" and value:find("/") then
                    print("    Route value:", value)
                    
                    -- Test this route
                    local routeResult = testRoute(value)
                    if routeResult then
                        table.insert(successfulRoutes, routeResult)
                    end
                end
            end
            
            -- If the value is a string that looks like a route
            if type(value) == "string" and value:find("/") then
                print("  Found potential route value:", value)
                
                -- Test this route
                local routeResult = testRoute(value)
                if routeResult then
                    table.insert(successfulRoutes, routeResult)
                end
            end
            
            -- If it's a table, it might contain routes
            if type(value) == "table" then
                for subKey, subValue in pairs(value) do
                    if type(subValue) == "string" and subValue:find("/") then
                        print("  Found nested route:", subValue)
                        
                        -- Test this route
                        local routeResult = testRoute(subValue)
                        if routeResult then
                            table.insert(successfulRoutes, routeResult)
                        end
                    end
                end
            end
        end
    else
        print("  Failed to load package:", packagePath)
    end
end

-- Print summary of successful routes
print("\n=========== SUMMARY ===========")
print("Total successful routes:", #successfulRoutes)

if #successfulRoutes > 0 then
    print("\nSuccessful routes:")
    for i, result in ipairs(successfulRoutes) do
        print(i .. ".", result.route, "with", result.params)
        print("   Items/entries:", result.count or "N/A")
    end
    
    -- Print details of the first successful route that returned a table
    for _, result in ipairs(successfulRoutes) do
        if type(result.result) == "table" then
            print("\nDetails of route:", result.route)
            local count = 0
            for k, v in pairs(result.result) do
                count = count + 1
                if count <= 5 then
                    if type(v) == "table" then
                        print("  Entry:", k)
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
            
            break  -- Only show details for the first successful table
        end
    end
end

print("================================")
print("\nScript completed - Router path exploration finished.") 