-- Wait for the game to load
repeat
    task.wait(0.1)
until game:IsLoaded()

-- Reference to services
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local API = ReplicatedStorage:WaitForChild("API")

-- Based on the decompiled code, try to access the inventory database
print("Attempting to access inventory database...")

-- Access the SharedModules path from the decompiled code
local SharedModules = ReplicatedStorage:WaitForChild("SharedModules", 10)
if not SharedModules then
    warn("SharedModules not found in ReplicatedStorage")
    return
end

print("SharedModules found!")

-- Try to access ContentPacks
local ContentPacks = SharedModules:WaitForChild("ContentPacks", 10)
if not ContentPacks then
    warn("ContentPacks not found in SharedModules")
    return
end

print("ContentPacks found!")
print("Exploring pet data in all packs...")

-- Table to store all found pets
local allPets = {}
local petPacks = {}

-- Iterate through all packs and try to require their pet modules
for _, pack in pairs(ContentPacks:GetChildren()) do
    local inventorySubDB = pack:FindFirstChild("InventorySubDB")
    if inventorySubDB then
        local petsCategory = inventorySubDB:FindFirstChild("Pets")
        if petsCategory then
            print("\nExploring Pets in Pack:", pack.Name)
            -- Try to require the module
            local success, petsModule = pcall(function()
                return require(petsCategory)
            end)
            
            if success and petsModule then
                print("  Successfully required pets module for:", pack.Name)
                
                -- Different packs may have different structures, so try different approaches
                if type(petsModule) == "table" then
                    petPacks[pack.Name] = {}
                    
                    -- Try iterating through the module
                    local petCount = 0
                    for key, petData in pairs(petsModule) do
                        petCount = petCount + 1
                        -- Store basic info about each pet
                        if type(petData) == "table" then
                            local petInfo = {
                                kind = petData.kind or "unknown",
                                name = petData.name or "unnamed",
                                rarity = petData.rarity or "unknown",
                                pack = pack.Name
                            }
                            table.insert(allPets, petInfo)
                            table.insert(petPacks[pack.Name], petInfo)
                            
                            -- Print only the first 3 pets to avoid flooding the output
                            if petCount <= 3 then
                                print("    Pet:", petInfo.kind or key)
                                print("      Name:", petInfo.name)
                                print("      Rarity:", petInfo.rarity)
                                -- Print other interesting properties if they exist
                                for propName, propValue in pairs(petData) do
                                    if propName ~= "kind" and propName ~= "name" and propName ~= "rarity" and 
                                       type(propValue) ~= "table" and type(propValue) ~= "function" then
                                        print("      " .. propName .. ":", tostring(propValue))
                                    end
                                end
                            end
                        end
                    end
                    print("  Total pets in", pack.Name .. ":", petCount)
                else
                    print("  Module is not a table, type:", type(petsModule))
                end
            else
                print("  Failed to require pets module for", pack.Name .. ":", petsModule)
                
                -- Try an alternative approach - explore the module's children
                for _, child in pairs(petsCategory:GetChildren()) do
                    if child:IsA("ModuleScript") then
                        print("  Found pet module:", child.Name)
                        -- Try to require this specific module
                        local success2, petModule = pcall(function()
                            return require(child)
                        end)
                        
                        if success2 and type(petModule) == "table" then
                            print("    Successfully required:", child.Name)
                            -- Print some properties if available
                            for key, value in pairs(petModule) do
                                if type(value) ~= "table" and type(value) ~= "function" then
                                    print("    " .. key .. ":", tostring(value))
                                end
                            end
                        end
                    end
                end
            end
        end
    end
end

print("\n===== PET SUMMARY =====")
print("Total unique pets found:", #allPets)
print("Packs with pets:", table.concat(table.keys(petPacks), ", "))

-- Print the API remote functions related to pets
print("\n===== PET API FUNCTIONS =====")
-- Try to find pet-related API functions
for _, category in pairs(API:GetChildren()) do
    if string.find(string.lower(category.Name), "pet") then
        print("Pet-related API category found:", category.Name)
        for _, item in pairs(category:GetChildren()) do
            print("  ", item.Name, "-", item.ClassName)
        end
    end
end

-- Now try to invoke the RemoteFunctions
print("\n===== INVOKING API FUNCTIONS =====")

-- FetchProfile
print("Invoking FetchProfile RemoteFunction...")
local fetchSuccess, profileData = pcall(function()
    return API.PlayerProfile.FetchProfile:InvokeServer()
end)

if fetchSuccess and type(profileData) == "table" then
    print("Profile data received!")
    
    -- Look for inventory in the profile data
    local foundInventory = false
    for key, value in pairs(profileData) do
        if key == "inventory" or key == "pets" or string.find(string.lower(key), "pet") then
            foundInventory = true
            print("  Found pet-related data:", key)
            if type(value) == "table" then
                if #value > 0 then
                    print("  Contains", #value, "items")
                    -- Print details of first few items
                    for i = 1, math.min(3, #value) do
                        print("    Item", i, ":")
                        if type(value[i]) == "table" then
                            for itemKey, itemValue in pairs(value[i]) do
                                if type(itemValue) ~= "table" and type(itemValue) ~= "function" then
                                    print("      " .. itemKey .. ":", tostring(itemValue))
                                end
                            end
                        else
                            print("      Value:", tostring(value[i]))
                        end
                    end
                else
                    print("  Empty table or dictionary with keys:")
                    local count = 0
                    for itemKey, _ in pairs(value) do
                        count = count + 1
                        if count <= 10 then
                            print("    Key:", itemKey)
                        end
                    end
                    if count > 10 then
                        print("    ... and", count - 10, "more keys")
                    end
                end
            else
                print("  Value type:", type(value))
            end
        end
    end
    
    if not foundInventory then
        print("No direct pet or inventory data found in profile.")
        print("Profile data keys:")
        for key, value in pairs(profileData) do
            print("  ", key, "-", type(value))
        end
    end
else
    warn("Error invoking FetchProfile:", profileData)
end

-- Invoke RemotePetReturnedObject
print("\nInvoking RemotePetReturnedObject RemoteFunction...")
local petSuccess, petData = pcall(function()
    return API.PetObject.RemotePetReturnedObject:InvokeServer("petId123")
end)

if petSuccess then
    print("PET RETURN DATA:", type(petData))
    if type(petData) == "table" then
        for key, value in pairs(petData) do
            if type(value) ~= "table" and type(value) ~= "function" then
                print("  " .. key .. ":", tostring(value))
            end
        end
    else
        print(tostring(petData))
    end
else
    warn("Error invoking RemotePetReturnedObject:", petData)
    -- Try with no arguments
    print("Trying with no arguments...")
    local petSuccess2, petData2 = pcall(function()
        return API.PetObject.RemotePetReturnedObject:InvokeServer()
    end)
    
    if petSuccess2 then
        print("PET RETURN DATA (no args):", type(petData2))
        if type(petData2) == "table" then
            for key, value in pairs(petData2) do
                if type(value) ~= "table" and type(value) ~= "function" then
                    print("  " .. key .. ":", tostring(value))
                end
            end
        else
            print(tostring(petData2))
        end
    end
end

print("Script completed - Pet database exploration finished.")
