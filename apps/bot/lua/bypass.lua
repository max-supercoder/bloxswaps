-- https://www.roblox.com/games/920587237

-- actually its more like a dehasher/beautifier combo. this is the actual dehasher
--[[
for unhashed, remote in next, getupvalue(require(game:GetService("ReplicatedStorage").Fsys).load("RouterClient").init, 4) do
    remote.Name = unhashed
    remote:GetPropertyChangedSignal("Name"):Connect(function() remote.Name = unhashed end)
end
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RouterClient = require(ReplicatedStorage.Fsys).load("RouterClient")

-- Helper function for getting object keys
local function getTableKeys(obj)
    local keys = {}
    for k, _ in pairs(obj) do
        table.insert(keys, k)
    end
    return keys
end

print("Enhanced Dehasher starting - RouterClient loaded")

-- Find maximum number of upvalues
print("Determining maximum number of upvalues...")
local maxUpvalueIndex = 0
local i = 1
while true do
    local success = pcall(function() return getupvalue(RouterClient.init, i) end)
    if not success then
        maxUpvalueIndex = i - 1
        break
    end
    i = i + 1
    -- Safety check to prevent infinite loops
    if i > 1000 then
        maxUpvalueIndex = 1000
        print("Safety limit reached at 1000 upvalues")
        break
    end
end
print("Maximum upvalue index found:", maxUpvalueIndex)

-- Debug to see what's happening with the upvalues
print("Checking all upvalues in RouterClient.init:")

-- First, scan and report on all upvalues to better understand the structure
for i = 1, maxUpvalueIndex do
    local success, value = pcall(function() return getupvalue(RouterClient.init, i) end)
    if success then
        print("  Upvalue", i, "found, type:", typeof(value))
        
        -- If it's a table, check if it could be our remotes table
        if typeof(value) == "table" then
            print("    Table size:", #value)
            local keyCount = 0
            local remoteCount = 0
            local hasNameWithSlash = false
            
            for k, v in pairs(value) do
                keyCount = keyCount + 1
                if typeof(v) == "Instance" and (v:IsA("RemoteEvent") or v:IsA("RemoteFunction")) then
                    remoteCount = remoteCount + 1
                    print("    Found a remote with key:", k)
                    if typeof(k) == "string" and string.find(k, "/") then
                        hasNameWithSlash = true
                        print("    Key contains a slash:", k)
                    end
                end
                
                -- Only print first 5 keys to avoid spamming
                if keyCount <= 5 then
                    print("    Key:", k, "Value type:", typeof(v))
                end
            end
            
            print("    Total keys:", keyCount)
            print("    Remote instances:", remoteCount)
            print("    Has slash in keys:", hasNameWithSlash)
        end
    else
        print("  Upvalue", i, "not found or error")
    end
end

-- Continue with the original script but with improvements...
local remotesTables = {} -- Store multiple tables that may contain remotes
print("Finding all tables that could contain remotes...")
-- Find all tables that could contain remotes
for i = 1, maxUpvalueIndex do
    local success, value = pcall(function() return getupvalue(RouterClient.init, i) end)
    if success and typeof(value) == "table" then
        -- Check if this looks like a remotes table
        local remotesFound = 0
        for k, v in pairs(value) do
            if typeof(v) == "Instance" and (v:IsA("RemoteEvent") or v:IsA("RemoteFunction")) then
                remotesFound = remotesFound + 1
            end
        end
        
        if remotesFound > 0 then
            table.insert(remotesTables, {
                index = i,
                table = value,
                remoteCount = remotesFound
            })
            print("Found potential remotes table at upvalue", i, "with", remotesFound, "remotes")
        end
    end
end

print("Found", #remotesTables, "tables containing remotes")

-- Process all found tables
local renamedCount = 0
local categories = {}

-- Default category for remotes without a clear category
local defaultCategory = "Uncategorized"
if not categories[defaultCategory] then
    local folder = Instance.new("Folder")
    folder.Name = defaultCategory
    folder.Parent = ReplicatedStorage.API
    categories[defaultCategory] = folder
end

for _, tableInfo in ipairs(remotesTables) do
    print("Processing table from upvalue", tableInfo.index, "with", tableInfo.remoteCount, "remotes")
    
    for name, remote in pairs(tableInfo.table) do
        if typeof(remote) == "Instance" and (remote:IsA("RemoteEvent") or remote:IsA("RemoteFunction")) then
            local category = defaultCategory
            local eventName = tostring(name)
            
            -- For remotes with slash in name, extract category and name
            if typeof(name) == "string" and name:find("/") then
                local parts = string.split(name, "/")
                category = string.gsub(parts[1], "API", "")
                eventName = parts[2]
            end
            
            -- Create category folder if it doesn't exist
            if not categories[category] then
                local folder = Instance.new("Folder")
                folder.Name = category
                folder.Parent = ReplicatedStorage.API
                categories[category] = folder
            end
            
            -- Check if remote is already parented and renamed
            local shouldRename = true
            if remote.Parent ~= nil and remote.Parent.Name == category and remote.Name == eventName then
                shouldRename = false
            end
            
            if shouldRename then
                -- Move and rename the remote
                remote.Name = eventName
                remote.Parent = categories[category]
                
                -- Keep the name from changing
                remote:GetPropertyChangedSignal("Name"):Connect(function() 
                    remote.Name = eventName 
                end)
                
                renamedCount = renamedCount + 1
                print("Renamed:", name, "->", category .. "/" .. eventName)
            end
        end
    end
end

-- Also check for any existing remotes directly in API
local API = ReplicatedStorage:FindFirstChild("API")
if API then
    print("Processing all remotes directly in API folder...")
    for index, child in ipairs(API:GetChildren()) do
        if typeof(child) == "Instance" and (child:IsA("RemoteEvent") or child:IsA("RemoteFunction")) then
            local name = child.Name
            local category = defaultCategory
            local eventName = name
            
            -- For remotes with slash in name, extract category and name
            if name:find("/") then
                print("Found unhashed remote directly in API [", index, "]:", name)
                local parts = string.split(name, "/")
                category = string.gsub(parts[1], "API", "")
                eventName = parts[2]
                
                -- Create category folder if it doesn't exist
                if not categories[category] then
                    local folder = Instance.new("Folder")
                    folder.Name = category
                    folder.Parent = API
                    categories[category] = folder
                end
                
                -- Move and rename the remote
                child.Name = eventName
                child.Parent = categories[category]
                
                -- Keep the name from changing
                child:GetPropertyChangedSignal("Name"):Connect(function() 
                    child.Name = eventName 
                end)
                
                renamedCount = renamedCount + 1
            else
                print("Found remote at index", index, "in API:", name)
                
                -- For remotes with common known patterns, try to infer category (optional)
                -- Example: if name contains "Trade", put in Trade category
                -- You can add more categorization logic here based on your knowledge of the game
                
                if name:match("[Tt]rade") then
                    category = "Trade"
                elseif name:match("[Pp]et") then
                    category = "Pet"
                elseif name:match("[Hh]ouse") or name:match("[Hh]ousing") then
                    category = "Housing"
                end
                
                -- Create category folder if it doesn't exist
                if not categories[category] then
                    local folder = Instance.new("Folder")
                    folder.Name = category
                    folder.Parent = API
                    categories[category] = folder
                end
                
                -- Only move if not already in the right category
                if child.Parent.Name ~= category then
                    child.Parent = categories[category]
                    renamedCount = renamedCount + 1
                end
            end
        end
    end
end

print("Dehasher complete! Renamed", renamedCount, "remotes in total")
print("Categories created:", table.concat(getTableKeys(categories), ", "))

