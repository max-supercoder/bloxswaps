--!strict
-- Trade Handler Module for Bot (Adopt Me)
-- Mirrors the MM2 tradeHandler responsibilities using the Adopt Me Fsys/RouterClient APIs.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

-- Adopt Me core systems (loaded via Fsys, see archive/adoptme.lua + archive/tradeapp.lua)
local Fsys = require(ReplicatedStorage:WaitForChild("Fsys")).load
local ClientData = Fsys("ClientData")
local ItemDB = Fsys("ItemDB")
local RouterClient = Fsys("RouterClient")

-- Optional legacy API remotes (fallback path, see archive/adoptme.lua)
local API = ReplicatedStorage:FindFirstChild("API")
local TradeAPI = API and API:FindFirstChild("TradeAPI")
local AddItem = TradeAPI and TradeAPI:FindFirstChild("AddItemToOffer")
local AcceptNegotiation = TradeAPI and TradeAPI:FindFirstChild("AcceptNegotiation")
local ConfirmTrade = TradeAPI and TradeAPI:FindFirstChild("ConfirmTrade")
local DeclineTrade = TradeAPI and TradeAPI:FindFirstChild("DeclineTrade")

-- tradeapp SharedConstants.negotiation_lock_time — accept is blocked until this passes after last offer change
local NEGOTIATION_LOCK_SECONDS = 5
local ACCEPT_MAX_ATTEMPTS = 8
local ACCEPT_VERIFY_SECONDS = 3
local POLL_INTERVAL = 0.5

-- Bot state for auto-accept and API trade correlation
local botState = {
	shouldAcceptRequests = true,
	currentBotTradeId = nil :: number?,
}

-- ============================================================================
-- Low level helpers
-- ============================================================================

local function waitForBotTradeId(): number?
	if botState.currentBotTradeId then
		return botState.currentBotTradeId
	end
	for _ = 1, 50 do
		task.wait(0.1)
		if botState.currentBotTradeId then
			return botState.currentBotTradeId
		end
	end
	warn("[TRADE] Timed out waiting for botTradeId")
	return nil
end

local function fireTradeRemote(remoteName: string, ...): (boolean, any)
	local remote = RouterClient.get("TradeAPI/" .. remoteName)
	local args = { ... }
	local ok, result = pcall(function()
		if remote:IsA("RemoteFunction") then
			return remote:InvokeServer(table.unpack(args))
		end
		remote:FireServer(table.unpack(args))
		return nil
	end)
	if not ok then
		warn("[TRADE] TradeAPI/" .. remoteName .. " failed: " .. tostring(result))
	end
	return ok, result
end

local function getActiveTradeState(): any?
	return ClientData.get("trade")
end

-- Returns myOffer, partnerOffer, partner for the current local player
local function getTradeSides(tradeState: any)
	local isSender = LocalPlayer == tradeState.sender
	local myOffer = isSender and tradeState.sender_offer or tradeState.recipient_offer
	local partnerOffer = isSender and tradeState.recipient_offer or tradeState.sender_offer
	local partner = isSender and tradeState.recipient or tradeState.sender
	return myOffer, partnerOffer, partner
end

local function getItemBaseInfo(category: string, kind: string)
	return ItemDB[category] and ItemDB[category][kind]
end

-- Convert an offer item (category/kind/properties) into a flat description
local function describeOfferItem(item: any)
	local dbEntry = getItemBaseInfo(item.category, item.kind)
	local props = item.properties or {}
	return {
		unique = item.unique,
		kind = item.kind,
		category = item.category,
		name = (dbEntry and dbEntry.displayName) or item.kind,
		rarity = props.displayed_rarity or (dbEntry and dbEntry.rarity) or "unknown",
		neon = props.neon or false,
		mega_neon = props.mega_neon or false,
		flyable = props.flyable or false,
		rideable = props.rideable or false,
	}
end

-- Adopt Me pot shorthand from pet properties (matches ItemDetails.type in DB).
local function getPetPotType(props: any): string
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

-- Build { name, quantity, category } for trade offer payloads (matches backend TradeItemSchema).
-- name = pet.kind (DB inGameName); category = pot type (NFR, MFR, No Pot, …).
local function formatOfferItems(offer: any)
	local aggregated: { [string]: { name: string, quantity: number, category: string } } = {}

	if offer and offer.items then
		for _, item in ipairs(offer.items) do
			local name = item.kind
			local props = item.properties or {}
			local category = getPetPotType(props)
			local key = category .. "\0" .. name

			local entry = aggregated[key]
			if entry then
				entry.quantity += 1
			else
				aggregated[key] = {
					name = name,
					quantity = 1,
					category = category,
				}
			end
		end
	end

	local items = {}
	local i = 0
	for _, entry in pairs(aggregated) do
		i += 1
		items[i] = entry
	end
	return items
end

local function isMyNegotiationAccepted(tradeState: any): boolean
	if not tradeState then
		return false
	end
	local myOffer = select(1, getTradeSides(tradeState))
	return myOffer.negotiated == true
end

local function isMyTradeConfirmed(tradeState: any): boolean
	if not tradeState then
		return false
	end
	local myOffer = select(1, getTradeSides(tradeState))
	return myOffer.confirmed == true
end

-- ============================================================================
-- Inventory
-- ============================================================================

-- Get pet inventory. For the bot itself, reads ClientData "inventory".
-- For a trade partner, reads "trade_partner_inventory" when available.
local function getUserInventoryFromGame(player: Player): any?
	local inventory
	if player == LocalPlayer then
		inventory = ClientData.get("inventory")
		inventory = inventory and inventory.pets
	else
		-- Only available while a trade/backpack-access session is active
		local partnerInv = ClientData.get("trade_partner_inventory")
		inventory = partnerInv and partnerInv.pets
	end

	if not inventory then
		return nil
	end

	-- Group pets by display name -> count (matches MM2 inventory shape)
	local formattedInventory = {}
	for _, petData in pairs(inventory) do
		local baseInfo = ItemDB["pets"][petData.kind] or {}
		local inGameName = baseInfo.name or petData.kind
		formattedInventory[inGameName] = (formattedInventory[inGameName] or 0) + 1
	end

	return formattedInventory
end

-- Build websocket inventory array [{ inGameName, quantity, type }] for gameData.botInventory (trade_started).
-- For partners, wait briefly because trade_partner_inventory can arrive a moment after trade opens.
local function getInventoryItemsForEvent(player: Player, waitSeconds: number?): { [number]: any }
	local inventory
	if player == LocalPlayer then
		local localInv = ClientData.get("inventory")
		inventory = localInv and localInv.pets
	else
		local deadline = tick() + (waitSeconds or 2)
		repeat
			local partnerInv = ClientData.get("trade_partner_inventory")
			inventory = partnerInv and partnerInv.pets
			if inventory then
				break
			end
			task.wait(0.2)
		until tick() >= deadline
	end

	if not inventory then
		return {}
	end

	local byKey: { [string]: { inGameName: string, quantity: number, type: string } } = {}
	for _, petData in pairs(inventory) do
		local inGameName = petData.kind
		local props = petData.properties or {}
		local potType = getPetPotType(props)
		local key = inGameName .. "\0" .. potType

		local entry = byKey[key]	
		if entry then
			entry.quantity += 1
		else
			byKey[key] = {
				inGameName = inGameName,
				quantity = 1,
				type = potType,
			}
		end
	end

	local items = {}
	for _, entry in pairs(byKey) do
		table.insert(items, entry)
	end
	return items
end

local function inventoryLookupKey(name: string, category: string): string
	return string.lower(tostring(name)) .. ":" .. string.lower(tostring(category))
end

-- Quantities for cancel/integrity checks. Request items use name:category (TradeItem); snapshot uses inGameName:type.
local function getInventoryQuantitiesForItems(items: { { name: string, category: string } }): { [string]: number }
	local snapshot = getInventoryItemsForEvent(LocalPlayer)
	local byKey: { [string]: number } = {}
	for _, entry in ipairs(snapshot) do
		local key = inventoryLookupKey(entry.inGameName, entry.type)
		byKey[key] = (byKey[key] or 0) + entry.quantity
	end

	local quantities: { [string]: number } = {}
	for _, item in ipairs(items) do
		local key = inventoryLookupKey(item.name, item.category)
		quantities[key] = byKey[key] or 0
	end
	return quantities
end

-- ============================================================================
-- Offer / negotiation / confirmation actions
-- ============================================================================

local function getOfferExcludedUniqueIds(): { [string]: boolean }
	local excluded: { [string]: boolean } = {}
	local tradeState = getActiveTradeState()
	if not tradeState then
		return excluded
	end
	local myOffer = select(1, getTradeSides(tradeState))
	if myOffer and myOffer.items then
		for _, item in ipairs(myOffer.items) do
			if item.unique then
				excluded[tostring(item.unique)] = true
			end
		end
	end
	return excluded
end

local function isUniqueIdInMyOffer(uniqueId: string): boolean
	return getOfferExcludedUniqueIds()[tostring(uniqueId)] == true
end

local function addItemToOffer(uniqueId: string): boolean
	local id = tostring(uniqueId)
	if isUniqueIdInMyOffer(id) then
		return false
	end

	local ok = fireTradeRemote("AddItemToOffer", id)
	if not ok and AddItem then
		ok = pcall(function()
			AddItem:FireServer(id)
		end)
	end
	if not ok then
		return false
	end

	-- Remote can succeed without a new slot (e.g. duplicate uniqueId) — verify in ClientData.
	local verifyUntil = tick() + 2
	while tick() < verifyUntil do
		if isUniqueIdInMyOffer(id) then
			return true
		end
		task.wait(POLL_INTERVAL)
	end
	return false
end

-- Find a pet uniqueId matching name (pet.kind) and category (pot type) from add_items_to_trade.
-- criteria.excludeUniqueIds = pets already used this batch (offer slots are always excluded too).
local function findOwnPetUniqueId(criteria: any): string?
	local inventory = ClientData.get("inventory")
	if not inventory or not inventory.pets then
		return nil
	end

	local function normalize(value: any): string
		return string.lower(tostring(value))
	end

	local excludeSet: { [string]: boolean } = {}
	if criteria.excludeUniqueIds then
		for excludeId, _ in pairs(criteria.excludeUniqueIds) do
			excludeSet[tostring(excludeId)] = true
		end
	end
	for excludeId, _ in pairs(getOfferExcludedUniqueIds()) do
		excludeSet[excludeId] = true
	end

	for uniqueId, petData in pairs(inventory.pets) do
		local id = tostring(uniqueId)
		if not excludeSet[id] then
			local props = petData.properties or {}
			local name = petData.kind

			local matches = true
			if criteria.name ~= nil and normalize(name) ~= normalize(criteria.name) then
				matches = false
			end
			if criteria.category ~= nil and getPetPotType(props) ~= criteria.category then
				matches = false
			end

			if matches then
				return uniqueId
			end
		end
	end

	return nil
end

local function fireAcceptNegotiation()
	fireTradeRemote("AcceptNegotiation")
	if AcceptNegotiation then
		pcall(function()
			AcceptNegotiation:FireServer()
		end)
	end
end

-- Fire AcceptNegotiation and verify via ClientData (myOffer.negotiated == true).
-- Fires immediately and retries through the server negotiation lock.
local function acceptNegotiationWithVerify(): boolean
	local tradeState = getActiveTradeState()
	if isMyNegotiationAccepted(tradeState) then
		return true
	end

	for attempt = 1, ACCEPT_MAX_ATTEMPTS do
		tradeState = getActiveTradeState()
		if not tradeState then
			return false
		end
		if isMyNegotiationAccepted(tradeState) then
			return true
		end

		print("[TRADE] Firing AcceptNegotiation (attempt " .. attempt .. ")...")
		fireAcceptNegotiation()

		local verifyUntil = tick() + ACCEPT_VERIFY_SECONDS
		while tick() < verifyUntil do
			tradeState = getActiveTradeState()
			if not tradeState then
				return false
			end
			if isMyNegotiationAccepted(tradeState) then
				print("[TRADE] AcceptNegotiation verified (negotiated=true)")
				return true
			end
			task.wait(POLL_INTERVAL)
		end

		-- Server lock may still be active right after an offer change; retry quickly
		task.wait(0.35)
	end

	return false
end

local function fireConfirmTrade()
	fireTradeRemote("ConfirmTrade")
	if ConfirmTrade then
		pcall(function()
			ConfirmTrade:FireServer()
		end)
	end
end

-- Fire ConfirmTrade and verify via ClientData (myOffer.confirmed == true).
local function confirmTradeWithVerify(): boolean
	local tradeState = getActiveTradeState()
	if isMyTradeConfirmed(tradeState) then
		return true
	end

	for attempt = 1, ACCEPT_MAX_ATTEMPTS do
		tradeState = getActiveTradeState()
		if not tradeState then
			-- Trade closed; if it completed it will be nil — treat as success here
			return true
		end
		if isMyTradeConfirmed(tradeState) then
			return true
		end

		print("[TRADE] Firing ConfirmTrade (attempt " .. attempt .. ")...")
		fireConfirmTrade()

		local verifyUntil = tick() + ACCEPT_VERIFY_SECONDS
		while tick() < verifyUntil do
			tradeState = getActiveTradeState()
			if not tradeState then
				return true
			end
			if isMyTradeConfirmed(tradeState) then
				print("[TRADE] ConfirmTrade verified (confirmed=true)")
				return true
			end
			task.wait(POLL_INTERVAL)
		end

		task.wait(0.35)
	end

	return false
end

local function declineActiveTrade(): boolean
	local ok = fireTradeRemote("DeclineTrade")
	if not ok and DeclineTrade then
		pcall(function()
			DeclineTrade:FireServer()
		end)
	end
	return ok
end

-- Full accept flow: AcceptNegotiation first, then ConfirmTrade when in confirmation stage.
-- Called twice per trade (partner negotiates, then confirmation) — does not block waiting between stages.
local function acceptTradeFlow(): (boolean, string?)
	local tradeState = getActiveTradeState()
	if not tradeState then
		return false, "no_active_trade"
	end

	if not acceptNegotiationWithVerify() then
		return false, "accept_negotiation_failed"
	end

	tradeState = getActiveTradeState()
	if not tradeState then
		return false, "trade_closed"
	end

	if tradeState.current_stage ~= "confirmation" then
		return true, "negotiation_accepted"
	end

	if not confirmTradeWithVerify() then
		return false, "confirm_failed"
	end

	return true, "accepted"
end

local function findPlayerByName(playerName: string): Player?
	local needle = string.lower(playerName)
	for _, player in ipairs(Players:GetPlayers()) do
		if string.lower(player.Name) == needle or string.lower(player.DisplayName) == needle then
			return player
		end
	end
	return nil
end

local function sendTradeRequest(playerName: string): boolean
	local playerEvents = getgenv().PlayerEventsModule
	if not playerEvents or not playerEvents.hasSpawnedCharacter then
		warn("[TRADE] PlayerEventsModule not available")
		return false
	end

	local player = findPlayerByName(playerName)
	if not player then
		warn("[TRADE] Player not in server:", playerName)
		return false
	end

	if not playerEvents.hasSpawnedCharacter(player) then
		warn("[TRADE] Player has not spawned:", playerName)
		return false
	end

	return fireTradeRemote("SendTradeRequest", player)
end

-- ============================================================================
-- Auto-accept incoming trade requests
-- ============================================================================

local function startAutoAcceptLoop()
	task.spawn(function()
		local event = RouterClient.get_event("TradeAPI/TradeRequestReceived")
		event.OnClientEvent:Connect(function(fromPlayer, _offeredItems, _requestedItems)
			if not botState.shouldAcceptRequests then
				return
			end
			print("[TRADE] Auto-accepting trade request from " .. tostring(fromPlayer and fromPlayer.Name))
			pcall(function()
				RouterClient.get("TradeAPI/AcceptOrDeclineTradeRequest"):InvokeServer(fromPlayer, true)
			end)
		end)
	end)
end

-- Handle state updates from server
local function handleStateUpdate(data)
	if data.type == "bot_state_update" then
		if data.shouldAcceptRequests ~= nil then
			botState.shouldAcceptRequests = data.shouldAcceptRequests
			print("[BOT_STATE] Auto-accept updated:", botState.shouldAcceptRequests)
		end
		-- Assign unconditionally: JSON null becomes Lua nil (clears active trade id).
		local prevTradeId = botState.currentBotTradeId
		local nextId = data.currentBotTradeId
		if type(nextId) == "string" then
			nextId = tonumber(nextId)
		end
		botState.currentBotTradeId = nextId
		if prevTradeId ~= botState.currentBotTradeId then
			print(
				"[BOT_STATE] currentBotTradeId:",
				tostring(prevTradeId),
				"->",
				tostring(botState.currentBotTradeId)
			)
		end
	end
end

-- Nest pushes DB botTrade.id via bot_state_update. Must be bound before any waitForBotTradeId().
local function bindStateUpdateHandler()
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.handleStateUpdate = handleStateUpdate
	end
end

bindStateUpdateHandler()

-- ============================================================================
-- Trade event reporting (mirrors MM2: report start/update/accept/complete/cancel)
-- ============================================================================

-- ClientData "trade" callbacks lack RobloxScript capability — build payload there, send via task.spawn + WS queue.
local function reportTradeStarted(tradeState: any)
	local _, _, partner = getTradeSides(tradeState)
	print("[TRADE] Trade started with " .. tostring(partner and partner.Name))
	if not getgenv().WebSocketModule then
		return
	end
	local payload = {
		botId = tostring(getgenv().botId),
		userId = tostring(partner and partner.UserId or ""),
		username = partner and partner.Name or "",
		gameData = {
			-- User inventory snapshot disabled — API does not verify partner inventory at trade start.
			userInventory = {},
			botInventory = getInventoryItemsForEvent(LocalPlayer) or {},
		},
	}
	task.spawn(function()
		getgenv().WebSocketModule.sendWSMessage("trade_started", payload)
	end)
end

local function reportTradeUpdated(tradeState: any)
	local myOffer, partnerOffer, partner = getTradeSides(tradeState)
	if not getgenv().WebSocketModule or not partner then
		return
	end

	local userItems = formatOfferItems(partnerOffer)
	local botItems = formatOfferItems(myOffer)
	print("[TRADE] User updated trade with " .. #userItems .. " user items, " .. #botItems .. " bot items")

	task.spawn(function()
		local botTradeId = botState.currentBotTradeId or waitForBotTradeId()
		if not botTradeId then
			warn("[TRADE] trade_updated skipped — no botTradeId (bot_state_update not received?)")
			return
		end

		getgenv().WebSocketModule.sendWSMessage("trade_updated", {
			type = "trade_updated",
			botId = tostring(getgenv().botId),
			botTradeId = botTradeId,
			userId = tostring(partner.UserId),
			userItems = userItems,
			botItems = botItems,
		})
	end)
end

-- When the trade reaches confirmation, ask the API whether to confirm
local function reportTradeAcceptRequested(tradeState: any)
	local myOffer, partnerOffer, partner = getTradeSides(tradeState)
	if not getgenv().WebSocketModule or not partner then
		return
	end

	task.spawn(function()
		local botTradeId = waitForBotTradeId()
		if not botTradeId then
			warn("[TRADE] trade_accept_requested skipped — no botTradeId")
			return
		end

		getgenv().WebSocketModule.sendWSMessage("trade_accept_requested", {
			type = "trade_accept_requested",
			botId = tostring(getgenv().botId),
			botTradeId = botTradeId,
			userId = tostring(partner.UserId),
			tradeItems = {
				userItems = formatOfferItems(partnerOffer),
				botItems = formatOfferItems(myOffer),
			},
		})
	end)
end

local function reportTradeCompleted()
	print("[TRADE] Trade completed")
	if not getgenv().WebSocketModule then
		return
	end
	task.spawn(function()
		local tradeId = botState.currentBotTradeId
		getgenv().WebSocketModule.sendWSMessage("trade_completed", {
			type = "trade_completed",
			botId = tostring(getgenv().botId),
			botTradeId = tradeId or waitForBotTradeId(),
		})
		botState.currentBotTradeId = nil
	end)
end

local function reportTradeCancelled()
	print("[TRADE] Trade cancelled")
	if not getgenv().WebSocketModule then
		return
	end
	task.spawn(function()
		getgenv().WebSocketModule.sendWSMessage("trade_cancelled", {
			type = "trade_cancelled",
			botId = tostring(getgenv().botId),
			botTradeId = botState.currentBotTradeId,
		})
		botState.currentBotTradeId = nil
	end)
end

-- Monitor ClientData "trade" for lifecycle transitions and report to the API.
local function setupTradeHandlers()
	-- Re-bind after index.luau connects WS (MM2 does this here). Fixes load order when
	-- tradeHandler ran before websocket.luau created WebSocketModule.
	bindStateUpdateHandler()

	local prevState: any = getActiveTradeState()
	local prevStage: string? = prevState and prevState.current_stage
	local prevTradeId = prevState and prevState.trade_id
	local prevOfferSignature: string? = nil
	local prevPartnerNegotiated = false
	local bothConfirmedSeen = false

	local function offerSignature(tradeState: any): string
		local parts = {}
		local myOffer, partnerOffer = getTradeSides(tradeState)
		for _, offer in { myOffer, partnerOffer } do
			for _, item in ipairs(offer.items) do
				table.insert(parts, tostring(item.unique or item.kind))
			end
			table.insert(parts, "|")
		end
		table.sort(parts)
		return table.concat(parts, ",")
	end

	ClientData.register_callback_plus_existing("trade", function(_, newState)
		-- Trade ended
		if newState == nil then
			if prevState ~= nil then
				if bothConfirmedSeen then
					reportTradeCompleted()
				else
					reportTradeCancelled()
				end
			end
			prevState = nil
			prevStage = nil
			prevTradeId = nil
			prevOfferSignature = nil
			prevPartnerNegotiated = false
			bothConfirmedSeen = false
			return
		end

		-- New trade started
		if prevState == nil or newState.trade_id ~= prevTradeId then
			botState.currentBotTradeId = nil
			prevState = newState
			prevStage = newState.current_stage
			prevTradeId = newState.trade_id
			prevOfferSignature = offerSignature(newState)
			prevPartnerNegotiated = false
			bothConfirmedSeen = false
			reportTradeStarted(newState)
			return
		end

		-- Track whether both sides confirmed (to distinguish completion from cancel)
		local myOffer, partnerOffer = getTradeSides(newState)
		if myOffer.confirmed and partnerOffer.confirmed then
			bothConfirmedSeen = true
		end

		-- Offer changed → report update
		local sig = offerSignature(newState)
		if sig ~= prevOfferSignature then
			prevOfferSignature = sig
			reportTradeUpdated(newState)
		end

		-- Partner accepted negotiation → backend runs acceptTradeFlow (AcceptNegotiation step)
		if newState.current_stage == "negotiation" then
			if partnerOffer.negotiated and not prevPartnerNegotiated and not myOffer.negotiated then
				reportTradeAcceptRequested(newState)
			end
		end

		-- Confirmation stage → backend runs acceptTradeFlow (ConfirmTrade step)
		if newState.current_stage == "confirmation" and prevStage ~= "confirmation" then
			reportTradeAcceptRequested(newState)
		end

		prevPartnerNegotiated = partnerOffer.negotiated == true
		prevStage = newState.current_stage
		prevState = newState
	end)
end

-- Export functions (mirrors MM2 TradeHandlerModule plus Adopt Me trade actions)
getgenv().TradeHandlerModule = {
	startAutoAcceptLoop = startAutoAcceptLoop,
	setupTradeHandlers = setupTradeHandlers,
	getUserInventoryFromGame = getUserInventoryFromGame,
	getInventoryItemsForEvent = getInventoryItemsForEvent,
	getInventoryQuantitiesForItems = getInventoryQuantitiesForItems,
	sendTradeRequest = sendTradeRequest,
	getActiveTradeState = getActiveTradeState,
	getTradeSides = getTradeSides,
	addItemToOffer = addItemToOffer,
	findOwnPetUniqueId = findOwnPetUniqueId,
	acceptTradeFlow = acceptTradeFlow,
	acceptNegotiationWithVerify = acceptNegotiationWithVerify,
	confirmTradeWithVerify = confirmTradeWithVerify,
	declineActiveTrade = declineActiveTrade,
}
