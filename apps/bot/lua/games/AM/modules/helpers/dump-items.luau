--!strict
-- Standalone Adopt Me item database dumper.
-- Run this in-game. Writes adopt-me-items.json when writefile is available.
-- Only includes tradable catalog items (excludes untradable items like Starter Egg).

local HttpService = game:GetService("HttpService")
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

if not game:IsLoaded() then
	game.Loaded:Wait()
end

local function tableHasEntries(value: any): boolean
	return type(value) == "table" and next(value) ~= nil
end

local function resolveImage(entry: any): string?
	if type(entry.image) == "string" and entry.image ~= "" then
		return entry.image
	end

	if type(entry.get_image) == "function" then
		local ok, image = pcall(function()
			return entry.get_image()
		end)
		if ok and type(image) == "string" and image ~= "" then
			return image
		end
	end

	return nil
end

local function assetIdFromString(value: string): string?
	local assetId = value:match("rbxassetid://(%d+)") or value:match("asset/%?id=(%d+)") or value:match("[?&]id=(%d+)")
	if assetId then
		return assetId
	end

	if value:match("^%d+$") then
		return value
	end

	return nil
end

local function resolveAssetId(entry: any): string?
	local image = resolveImage(entry)
	if image then
		return assetIdFromString(image)
	end

	return nil
end

local function resolveDisplayName(entry: any): string
	if type(entry.display_name) == "string" and entry.display_name ~= "" then
		return entry.display_name
	end

	local originEntry = entry.origin_entry
	if type(originEntry) == "table" and type(originEntry.display_name) == "string" and originEntry.display_name ~= "" then
		return originEntry.display_name
	end

	if type(entry.name) == "string" and entry.name ~= "" then
		return entry.name
	end

	return entry.kind
end


local function createMockInventoryItem(category: string, kind: string): { [string]: any }
	return {
		category = category,
		kind = kind,
		properties = {},
	}
end

local function isStarterKind(kind: string): boolean
	return kind == "starter_egg"
		or kind == "tutorial_2025_egg"
		or string.sub(kind, 1, 12) == "starter_egg_"
end

local function isItemTradableFallback(entry: any, kind: string): boolean
	if entry.temporary == true then
		return false
	end

	if entry.is_egg == true and entry.donatable == false then
		return false
	end

	if isStarterKind(kind) then
		return false
	end

	if kind == "trade_license" or entry.tool == "TradeLicense" then
		return false
	end

	if kind == "practice_dog" or kind == "2d_kitty" or kind == "scoob" then
		return false
	end

	return true
end

local function loadItemHider(): any?
	local fsys = require(ReplicatedStorage:WaitForChild("Fsys"))
	local loadedOk, itemHider = pcall(function()
		return fsys.load("ItemHider")
	end)

	if loadedOk then
		return itemHider
	end

	warn(("Fsys.load(\"ItemHider\") failed; using fallback untradable heuristics: %s"):format(tostring(itemHider)))
	return nil
end

local function isItemTradable(entry: any, category: string, kind: string, itemHider: any?): boolean
	if itemHider and type(itemHider.is_item_tradeable) == "function" then
		local ok, result = pcall(function()
			return itemHider.is_item_tradeable(entry, createMockInventoryItem(category, kind))
		end)

		if ok and type(result) == "boolean" then
			return result
		end
	end

	return isItemTradableFallback(entry, kind)
end

local function prettyJson(value: any, indent: number?): string
	local depth = indent or 0
	local padding = string.rep("  ", depth)
	local childPadding = string.rep("  ", depth + 1)
	local valueType = typeof(value)

	if valueType == "string" or valueType == "number" or valueType == "boolean" then
		return HttpService:JSONEncode(value)
	end

	if value == nil then
		return "null"
	end

	if valueType ~= "table" then
		return HttpService:JSONEncode(tostring(value))
	end

	local arrayLength = #value
	local isArray = arrayLength > 0
	if isArray then
		for key in value do
			if type(key) ~= "number" then
				isArray = false
				break
			end
		end
	end

	if isArray then
		if arrayLength == 0 then
			return "[]"
		end

		local lines = table.create(arrayLength)
		for index, child in ipairs(value) do
			lines[index] = childPadding .. prettyJson(child, depth + 1)
		end

		return "[\n" .. table.concat(lines, ",\n") .. "\n" .. padding .. "]"
	end

	local keys = {}
	for key in value do
		table.insert(keys, key)
	end
	table.sort(keys, function(a, b)
		return tostring(a) < tostring(b)
	end)

	if #keys == 0 then
		return "{}"
	end

	local lines = table.create(#keys)
	for index, key in keys do
		local encodedKey = HttpService:JSONEncode(tostring(key))
		lines[index] = childPadding .. encodedKey .. ": " .. prettyJson(value[key], depth + 1)
	end

	return "{\n" .. table.concat(lines, ",\n") .. "\n" .. padding .. "}"
end

local function loadInventoryDb(): { [string]: { [string]: any } }
	local fsys = require(ReplicatedStorage:WaitForChild("Fsys"))
	local loadedInventoryDbOk, loadedInventoryDb = pcall(function()
		return fsys.load("InventoryDB")
	end)

	if loadedInventoryDbOk and type(loadedInventoryDb) == "table" then
		return loadedInventoryDb
	end

	warn(("Fsys.load(\"InventoryDB\") failed; falling back to raw ContentPacks scan: %s"):format(tostring(loadedInventoryDb)))

	local contentPacks = ReplicatedStorage:WaitForChild("SharedModules"):WaitForChild("ContentPacks")
	local loadTimers = require(ReplicatedFirst:WaitForChild("Load"):WaitForChild("LoadTimers"))
	local generatedItems = fsys.load("GeneratedItems")
	local inventoryDb = {
		pets = {},
		toys = {},
		food = {},
		gifts = {},
		roleplay = {},
		stickers = {},
		strollers = {},
		transport = {},
		pet_accessories = {},
	}
	local allowedSubDbs = {
		Pets = true,
		Toys = true,
		Food = true,
		Gifts = true,
		Roleplay = true,
		Stickers = true,
		Strollers = true,
		Transport = true,
		PetAccessories = true,
	}
	local seenKinds: { [string]: boolean } = {}

	local function addEntries(entries: { any })
		for _, entry in entries do
			if seenKinds[entry.kind] then
				error(("Two entries have the same kind: %s"):format(entry.kind))
			end

			if not entry.typechecked then
				error(("%s was not properly typechecked. Make sure you're using EntryHelper.lua"):format(entry.kind))
			end

			seenKinds[entry.kind] = true
			inventoryDb[entry.category][entry.kind] = entry
		end
	end

	for _, contentPack in contentPacks:GetChildren() do
		local inventorySubDb = contentPack:FindFirstChild("InventorySubDB")
		if inventorySubDb then
			for _, subDb in inventorySubDb:GetChildren() do
				if allowedSubDbs[subDb.Name] then
					local stopTimer = loadTimers.start_misc_timer(("081_inventory_db_%s_%s"):format(contentPack.Name, subDb.Name))
					local entries = require(subDb)
					stopTimer()
					addEntries(entries)
				end
			end
		end
	end

	for _, generatedItemFactory in generatedItems do
		addEntries(generatedItemFactory(inventoryDb))
	end

	return inventoryDb
end

local function formatItemEntry(category: string, kind: string, entry: any): { [string]: any }
	local supportsNeon = tableHasEntries(entry.neon_parts)
	local supportsMegaNeon = tableHasEntries(entry.mega_neon_parts)

	return {
		displayname = resolveDisplayName(entry),
		ingame_name = kind,
		type = category,
		neon = supportsNeon,
		rideable = false,
		flyable = false,
		mega_neon = supportsMegaNeon,
		image = resolveImage(entry),
		asset_id = resolveAssetId(entry),
		rarity = entry.rarity,
	}
end

local function buildDump()
	local inventoryDb = loadInventoryDb()
	local itemHider = loadItemHider()
	local items: { [number]: { [string]: any } } = {}
	local summary = {
		totalItems = 0,
		excludedUntradable = 0,
		byCategory = {} :: { [string]: number },
		tradableFilter = if itemHider and type(itemHider.is_item_tradeable) == "function"
			then "ItemHider.is_item_tradeable"
			else "fallback_heuristics",
	}

	for category, entries in pairs(inventoryDb) do
		summary.byCategory[category] = 0

		for kind, entry in pairs(entries) do
			if not isItemTradable(entry, category, kind, itemHider) then
				summary.excludedUntradable += 1
				continue
			end

			table.insert(items, formatItemEntry(category, kind, entry))
			summary.totalItems += 1
			summary.byCategory[category] += 1
		end
	end

	table.sort(items, function(a, b)
		if a.category ~= b.category then
			return a.category < b.category
		end
		return a.ingame_name < b.ingame_name
	end)

	return {
		generatedAtUnix = os.time(),
		placeId = game.PlaceId,
		jobId = game.JobId,
		summary = summary,
		items = items,
	}
end

local ok, result = pcall(buildDump)
if not ok then
	error(("Failed to dump Adopt Me item DB: %s"):format(tostring(result)))
end

local json = prettyJson(result)
local fileName = "adopt-me-items.json"
local writeFile = (getfenv() :: any).writefile :: ((string, string) -> ())?

if writeFile then
	writeFile(fileName, json)
	print(
		("[BloxSwaps] Wrote %s (%d tradable items, %d untradable excluded via %s)"):format(
			fileName,
			result.summary.totalItems,
			result.summary.excludedUntradable,
			result.summary.tradableFilter
		)
	)
else
	warn("[BloxSwaps] writefile is not available. Printing JSON in chunks.")
	for index = 1, #json, 6000 do
		print(json:sub(index, index + 5999))
	end
end
