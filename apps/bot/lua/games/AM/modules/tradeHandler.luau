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

-- Bot state for auto-accept
local botState = {
	shouldAcceptRequests = true,
}

-- ============================================================================
-- Low level helpers
-- ============================================================================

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

-- Build { name, quantity, category } from live offer.items (one slot per pet; quantity = count).
local function formatOfferItems(offer: any)
	local aggregated: { [string]: { name: string, quantity: number, category: string } } = {}

	if offer and offer.items then
		for _, item in ipairs(offer.items) do
			local dbEntry = getItemBaseInfo(item.category, item.kind)
			local displayName = (dbEntry and dbEntry.name) or item.kind
			local category = item.category or "pets"
			local key = category .. "\0" .. displayName

			local entry = aggregated[key]
			if entry then
				entry.quantity += 1
			else
				aggregated[key] = {
					name = displayName,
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
		local displayName = baseInfo.name or petData.kind
		formattedInventory[displayName] = (formattedInventory[displayName] or 0) + 1
	end

	return formattedInventory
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

-- Find a pet uniqueId in the bot's inventory matching the given criteria.
-- criteria.excludeUniqueIds = pets already used this batch (offer slots are always excluded too).
local function findOwnPetUniqueId(criteria: any): (string?, any?)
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
			local baseInfo = ItemDB["pets"][petData.kind] or {}
			local props = petData.properties or {}
			local displayName = baseInfo.name or petData.kind

			local matches = true
			if criteria.displayName ~= nil and not string.find(normalize(displayName), normalize(criteria.displayName), 1, true) then
				matches = false
			end
			if criteria.rarity ~= nil and normalize(baseInfo.rarity or "") ~= normalize(criteria.rarity) then
				matches = false
			end
			if criteria.neon ~= nil and (props.neon or false) ~= criteria.neon then
				matches = false
			end
			if criteria.megaNeon ~= nil and (props.mega_neon or false) ~= criteria.megaNeon then
				matches = false
			end
			if criteria.flyable ~= nil and (props.flyable or false) ~= criteria.flyable then
				matches = false
			end
			if criteria.rideable ~= nil and (props.rideable or false) ~= criteria.rideable then
				matches = false
			end

			if matches then
				return uniqueId, describeOfferItem({ category = "pets", kind = petData.kind, properties = props })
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
	end
end

-- Register state update handler
if getgenv().WebSocketModule then
	getgenv().WebSocketModule.handleStateUpdate = handleStateUpdate
end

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
			userInventory = {},
			botInventory = {},
		},
	}
	task.spawn(function()
		getgenv().WebSocketModule.sendWSMessage("trade_started", payload)
	end)
end

local function reportTradeUpdated(tradeState: any)
	local _, partnerOffer, partner = getTradeSides(tradeState)
	local userItems = formatOfferItems(partnerOffer)
	print("[TRADE] User updated trade with " .. #userItems .. " items")
	if not getgenv().WebSocketModule or not partner then
		return
	end
	local payload = {
		botId = tostring(getgenv().botId),
		userId = tostring(partner.UserId),
		userItems = userItems,
		gameData = {
			userInventory = {},
			botInventory = {},
		},
	}
	task.spawn(function()
		getgenv().WebSocketModule.sendWSMessage("trade_updated", payload)
	end)
end

-- When the trade reaches confirmation, ask the API whether to confirm
local function reportTradeAcceptRequested(tradeState: any)
	local myOffer, partnerOffer = getTradeSides(tradeState)
	if not getgenv().WebSocketModule then
		return
	end
	print("formatOfferItems(partnerOffer)", formatOfferItems(partnerOffer))
	local payload = {
		botId = tostring(getgenv().botId),
		tradeItems = {
			receiveItems = formatOfferItems(partnerOffer),
			giveItems = formatOfferItems(myOffer),
		},
	}
	task.spawn(function()
		getgenv().WebSocketModule.sendWSMessage("trade_accept_requested", payload)
	end)
end

local function reportTradeCompleted()
	print("[TRADE] Trade completed")
	if getgenv().WebSocketModule then
		task.spawn(function()
			getgenv().WebSocketModule.sendWSMessage("trade_completed", {
				botId = tostring(getgenv().botId),
			})
		end)
	end
end

local function reportTradeCancelled()
	print("[TRADE] Trade cancelled")
	if getgenv().WebSocketModule then
		task.spawn(function()
			getgenv().WebSocketModule.sendWSMessage("trade_cancelled", {
				botId = tostring(getgenv().botId),
			})
		end)
	end
end

-- Monitor ClientData "trade" for lifecycle transitions and report to the API.
local function setupTradeHandlers()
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
	-- Adopt Me action helpers used by botActions
	getActiveTradeState = getActiveTradeState,
	getTradeSides = getTradeSides,
	addItemToOffer = addItemToOffer,
	findOwnPetUniqueId = findOwnPetUniqueId,
	acceptTradeFlow = acceptTradeFlow,
	acceptNegotiationWithVerify = acceptNegotiationWithVerify,
	confirmTradeWithVerify = confirmTradeWithVerify,
	declineActiveTrade = declineActiveTrade,
}
