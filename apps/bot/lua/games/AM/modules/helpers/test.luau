--!strict
-- Standalone Adopt Me debug dump — no tradeHandler / bot modules required.
-- Run in-game after Fsys + ClientData are available (executor or copy-paste).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

local Fsys = require(ReplicatedStorage:WaitForChild("Fsys")).load
local ClientData = Fsys("ClientData")
local ItemDB = Fsys("ItemDB")

local function getPetPotType(props: { [string]: any }): string
	props = props or {}
	if props.flyable and props.rideable then
		if props.mega_neon then
			return "MFR"
		end
		if props.neon then
			return "NFR"
		end
		return "FR"
	end
	return "No Pot"
end

local function getItemDisplayName(category: string, kind: string): string
	local dbEntry = ItemDB[category] and ItemDB[category][kind]
	if dbEntry then
		return dbEntry.display_name or dbEntry.displayName or dbEntry.name or kind
	end
	return kind
end

local function aggregateOfferItems(offer: any): { { name: string, quantity: number, category: string } }
	local aggregated: { [string]: { name: string, quantity: number, category: string } } = {}
	if offer and offer.items then
		for _, item in ipairs(offer.items) do
			local name = item.kind
			local pot = getPetPotType(item.properties or {})
			local key = pot .. "\0" .. name
			local entry = aggregated[key]
			if entry then
				entry.quantity += 1
			else
				aggregated[key] = { name = name, quantity = 1, category = pot }
			end
		end
	end
	local rows = {}
	for _, entry in pairs(aggregated) do
		table.insert(rows, entry)
	end
	return rows
end

local function getTradeSides(tradeState: any)
	local isSender = LocalPlayer == tradeState.sender
	local myOffer = isSender and tradeState.sender_offer or tradeState.recipient_offer
	local partnerOffer = isSender and tradeState.recipient_offer or tradeState.sender_offer
	local partner = isSender and tradeState.recipient or tradeState.sender
	return myOffer, partnerOffer, partner
end

local function getPetsForPlayer(player: Player): { [string]: any }?
	if player == LocalPlayer then
		local inv = ClientData.get("inventory")
		return inv and inv.pets
	end
	local partnerInv = ClientData.get("trade_partner_inventory")
	return partnerInv and partnerInv.pets
end

local function printInventoryUniqueIds(player: Player)
	local pets = getPetsForPlayer(player)
	if not pets then
		warn("[AM-DEBUG] No pets inventory for", player.Name)
		return
	end

	local rows: { { uniqueId: string, kind: string, pot: string } } = {}
	for uniqueId, petData in pairs(pets) do
		table.insert(rows, {
			uniqueId = tostring(uniqueId),
			kind = tostring(petData.kind),
			pot = getPetPotType(petData.properties or {}),
		})
	end
	table.sort(rows, function(a, b)
		if a.kind ~= b.kind then
			return a.kind < b.kind
		end
		if a.pot ~= b.pot then
			return a.pot < b.pot
		end
		return a.uniqueId < b.uniqueId
	end)

	print(("[AM-DEBUG] inventory.pets — %s (%d):"):format(player.Name, #rows))
	for _, row in ipairs(rows) do
		print(("  %s | kind=%s | pot=%s"):format(row.uniqueId, row.kind, row.pot))
	end
end

local function printOfferSide(label: string, offer: any)
	print(("\n--- %s ---"):format(label))
	if not offer then
		print("  (nil)")
		return
	end

	print(("  negotiated=%s confirmed=%s"):format(tostring(offer.negotiated), tostring(offer.confirmed)))
	for key, value in pairs(offer) do
		if key ~= "items" and key ~= "negotiated" and key ~= "confirmed" then
			print(("  %s = %s"):format(tostring(key), tostring(value)))
		end
	end

	local items = offer.items or {}
	print(("  items (%d):"):format(#items))
	for index, item in ipairs(items) do
		local props = item.properties or {}
		print(
			("    [%d] unique=%s | kind=%s | inv_category=%s | display=%s | pot=%s | neon=%s mega=%s fly=%s ride=%s"):format(
				index,
				tostring(item.unique or "(none)"),
				tostring(item.kind),
				tostring(item.category),
				getItemDisplayName(tostring(item.category), tostring(item.kind)),
				getPetPotType(props),
				tostring(props.neon),
				tostring(props.mega_neon),
				tostring(props.flyable),
				tostring(props.rideable)
			)
		)
	end

	local aggregated = aggregateOfferItems(offer)
	print(("  aggregated (name + pot only, %d rows):"):format(#aggregated))
	for _, entry in ipairs(aggregated) do
		print(("    %dx %s | pot=%s"):format(entry.quantity, entry.name, entry.category))
	end
end

local function printTradeState()
	local tradeState = ClientData.get("trade")
	if not tradeState then
		warn("[AM-DEBUG] No active trade (ClientData.get('trade') is nil)")
		return
	end

	local myOffer, partnerOffer, partner = getTradeSides(tradeState)

	print("========== ClientData.trade ==========")
	print(("trade_id=%s current_stage=%s"):format(tostring(tradeState.trade_id), tostring(tradeState.current_stage)))
	print(
		("sender=%s (%s) | recipient=%s (%s) | you=%s"):format(
			tradeState.sender and tradeState.sender.Name or "?",
			tradeState.sender and tostring(tradeState.sender.UserId) or "?",
			tradeState.recipient and tradeState.recipient.Name or "?",
			tradeState.recipient and tostring(tradeState.recipient.UserId) or "?",
			LocalPlayer.Name
		)
	)
	if partner then
		print(("partner=%s (%s)"):format(partner.Name, tostring(partner.UserId)))
	end

	for key, value in pairs(tradeState) do
		if key ~= "sender" and key ~= "recipient" and key ~= "sender_offer" and key ~= "recipient_offer" then
			print(("topLevel.%s = %s"):format(tostring(key), tostring(value)))
		end
	end

	printOfferSide("myOffer", myOffer)
	printOfferSide("partnerOffer", partnerOffer)
	print("======================================")
end

local function waitForData()
	local deadline = tick() + 120
	while tick() < deadline do
		local lp = LocalPlayer
		if lp:GetAttribute("file_load_status") == "done" then
			local inv = ClientData.get("inventory")
			if inv and inv.pets then
				return
			end
		end
		task.wait(0.25)
	end
	warn("[AM-DEBUG] Timed out waiting for file_load_status + inventory.pets")
end

local function run()
	print("[AM-DEBUG] Standalone trade/inventory dump")
	waitForData()

	print("\n========== Inventories ==========")
	printInventoryUniqueIds(LocalPlayer)

	local tradeState = ClientData.get("trade")
	if tradeState then
		local _, _, partner = getTradeSides(tradeState)
		if partner then
			printInventoryUniqueIds(partner)
		end
		print("\n========== Trade offers ==========")
		printTradeState()
	else
		warn("[AM-DEBUG] No active trade — partner offer / partner inventory skipped")
	end
end

local ok, err = pcall(run)
if not ok then
	warn("[AM-DEBUG] Failed:", err)
end
