--!strict
-- Trade Handler Module for Bot

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LocalPlayer = Players.LocalPlayer

-- Trade System Components
local Trade = ReplicatedStorage:WaitForChild("Trade")
local AcceptRequest = Trade:WaitForChild("AcceptRequest")
local DeclineRequest = Trade:WaitForChild("DeclineRequest")
local SetRequestsEnabled = Trade:WaitForChild("SetRequestsEnabled")
local StartTrade = Trade:WaitForChild("StartTrade")
local UpdateTrade = Trade:WaitForChild("UpdateTrade")
local AcceptTrade = Trade:WaitForChild("AcceptTrade")
local DeclineTrade = Trade:WaitForChild("DeclineTrade")
local OfferItem = Trade:WaitForChild("OfferItem")
local GetTradeStatus = Trade:WaitForChild("GetTradeStatus")
local SendRequest = Trade:WaitForChild("SendRequest")

local function findPlayerByName(playerName: string): Player?
	local targetName = string.lower(playerName)
	for _, player in ipairs(Players:GetPlayers()) do
		local nameLower = string.lower(player.Name)
		if nameLower == targetName then
			return player
		end
	end
	return nil
end
type OfferItem = {
	Name: string,
	Quantity: number,
	Type: "Weapons" | "Pets" | "Misc",
}

type TradePlayer = {
	Player: Player,
	Offer: { OfferItem },
	Accepted: boolean,
}

type TradeStatus = {
	statusName: string,
	tradeState: {
		Locked: boolean,
		LastOffer: DateTime,
		Player2: TradePlayer,
		Player1: TradePlayer,
	},
}

-- Bot state for auto-accept. The open window is either a user's BotTrade or, during a shift
-- handover, an inter-bot BotTransfer. They index different tables, so they are carried separately
-- and every consumer asks currentLeg() rather than reading one of them.
local botState = {
	currentBotTradeId = nil :: number?,
	currentTransferId = nil :: number?,
	lastTradeSnapshot = nil :: any?,
	botInventoryBaseline = nil :: any?,
}

local function currentLeg(): any?
	if botState.currentBotTradeId then return { kind = "trade", id = botState.currentBotTradeId } end
	if botState.currentTransferId then return { kind = "transfer", id = botState.currentTransferId } end
	return nil
end

local function clearLeg(leg: any?)
	if not leg then return end
	-- Only clear if a new window has not already replaced this one
	if leg.kind == "trade" and botState.currentBotTradeId == leg.id then botState.currentBotTradeId = nil end
	if leg.kind == "transfer" and botState.currentTransferId == leg.id then botState.currentTransferId = nil end
end

-- The two id fields a message carries for a leg, in wire order: botTradeId, transferId.
local function legFields(leg: any?): (number?, number?)
	if not leg then return nil, nil end
	if leg.kind == "transfer" then return nil, leg.id end
	return leg.id, nil
end

-- Attempt to close a stuck orphan trade window with bounded retries and verification
local ORPHAN_CLOSE_MAX_RETRIES = 3
local ORPHAN_CLOSE_RETRY_DELAY = 0.3
-- Watchdog: how long a trade window can stay open without the API adopting it as a leg
-- before we treat it as orphan and close it. Must exceed the worst-case legit handshake
-- (queue + fast guards), which we've observed up to ~12s under load.
local ORPHAN_WATCHDOG_SECONDS = 15
-- Last-resort force-close cap; must exceed server MAX_TRADE_TIMEOUT (120s) so it never preempts a legit trade
local MAX_TRADE_WINDOW_SECONDS = 180

local function closeOrphanTrade(): boolean
	for attempt = 1, ORPHAN_CLOSE_MAX_RETRIES do
		pcall(function() DeclineTrade:FireServer() end)
		task.wait(ORPHAN_CLOSE_RETRY_DELAY)
		local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
		if ok then
			if not tradeState or not tradeState.Player1 then
				-- Confirmed: no active trade window
				return true
			end
			-- Still in trade
			if getgenv().WebSocketModule then
				getgenv().WebSocketModule.logEvent("warn", "[TRADE] closeOrphanTrade: still in trade after attempt " .. attempt .. "/" .. ORPHAN_CLOSE_MAX_RETRIES)
			end
		else
			-- GetTradeStatus call failed — indeterminate, keep retrying rather than assuming closed
			if getgenv().WebSocketModule then
				getgenv().WebSocketModule.logEvent("warn", "[TRADE] closeOrphanTrade: GetTradeStatus failed on attempt " .. attempt .. "/" .. ORPHAN_CLOSE_MAX_RETRIES .. ", retrying")
			end
		end
	end
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.logEvent("error", "[TRADE] closeOrphanTrade: failed to close trade window after " .. ORPHAN_CLOSE_MAX_RETRIES .. " retries")
	end
	return false
end

-- Wait for the server to adopt this window (bot_state_update can arrive after game events)
local function waitForLeg(): any?
	local leg = currentLeg()
	if leg then return leg end
	for i = 1, 50 do
		task.wait(0.1)
		leg = currentLeg()
		if leg then return leg end
	end
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.logEvent("warn", "[TRADE] Timed out waiting for a leg id")
		getgenv().WebSocketModule.sendWSMessage("trade_id_timeout", {
			botId = tostring(getgenv().botId),
			userId = botState.lastTradeSnapshot and botState.lastTradeSnapshot.userId or nil,
		})
	end
	-- Proactive orphan cleanup: close the stuck trade window so the user is not left waiting
	closeOrphanTrade()
	return nil
end

local itemsModule = nil

-- Load the item database module from the game
local function loadItemsModule()
	if itemsModule then
		return itemsModule
	end

	local success, result = pcall(function()
		local db = ReplicatedStorage:FindFirstChild("Database")
		if db and db:FindFirstChild("Sync") and db.Sync:FindFirstChild("Item") then
			local itemModule = db.Sync.Item
			if itemModule and itemModule:IsA("ModuleScript") then
				return require(itemModule)
			end
		end
		return nil
	end)

	if success and result then
		itemsModule = result
	end

	return itemsModule
end

-- Find item type from item name
local function findItemType(itemName: string): string?
	local module = loadItemsModule()
	if module and module[itemName] then
		return module[itemName].ItemType
	end
	return nil
end

local function getUserInventorySnapshot(player: Player): (any?, any?)
	local success, inventory = pcall(function()
		return game:GetService("ReplicatedStorage").Remotes.Extras.GetFullInventory:InvokeServer(player.Name)
	end)

	if not success or not inventory then
		return nil, nil
	end

	local formattedInventory = {}
	local inventoryByKey = {}
	local debugData = {
		rawItems = {},
		droppedUnknownType = {},
	}

	local function addItem(itemName: string, itemType: string, quantity: number)
		local key = itemName .. ":" .. itemType
		local existing = inventoryByKey[key]
		if existing then
			existing.quantity += quantity
			return
		end

		local entry = { quantity = quantity, type = itemType, inGameName = itemName }
		inventoryByKey[key] = entry
		table.insert(formattedInventory, entry)
	end

	local function appendOwnedItems(ownedItems: any, forcedType: string?, sectionName: string)
		if type(ownedItems) ~= "table" then
			return
		end

		for itemName, quantity in pairs(ownedItems) do
			if type(itemName) == "string" and type(quantity) == "number" and quantity > 0 then
				table.insert(debugData.rawItems, {
					name = itemName,
					section = sectionName,
					quantity = quantity,
				})

				local itemType = forcedType or findItemType(itemName)
				if itemType then
					addItem(itemName, itemType, quantity)
				else
					table.insert(debugData.droppedUnknownType, {
						name = itemName,
						section = sectionName,
						quantity = quantity,
					})
				end
			end
		end
	end

	appendOwnedItems(inventory.Weapons and inventory.Weapons.Owned, nil, "Weapons")
	appendOwnedItems(inventory.Pets and inventory.Pets.Owned, "Pet", "Pets")
	appendOwnedItems(inventory.Misc and inventory.Misc.Owned, "Misc", "Misc")

	for sectionName, sectionData in pairs(inventory) do
		if sectionName ~= "Weapons" and sectionName ~= "Pets" and sectionName ~= "Misc" then
			if type(sectionData) == "table" and sectionData.Owned then
				appendOwnedItems(sectionData.Owned, nil, sectionName)
			end
		end
	end

	return formattedInventory, debugData
end

-- Get user inventory from game
local function getUserInventoryFromGame(player: Player): any?
	local formattedInventory = getUserInventorySnapshot(player)
	return formattedInventory
end

-- Auto-accept trade requests. Gate on the live Roblox trade window via
-- GetTradeStatus rather than the API leg ids, so a stale API flag
-- can't pin the bot in a busy state when no trade is actually open.
-- Also acts as a watchdog: if a trade window stays open for ORPHAN_WATCHDOG_SECONDS
-- without the API ever adopting it as a leg, treat it as an orphan and close it.
local function startAutoAcceptLoop()
	task.spawn(function()
		local orphanWatchSince: number? = nil
		local windowOpenSince: number? = nil
		local windowUserId: number? = nil
		while true do
			task.wait(1)

			local ok, _, ts = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
			if not ok then continue end

			local hasOpenTrade = ts and ts.Player1 ~= nil
			if not hasOpenTrade then
				orphanWatchSince = nil
				windowOpenSince = nil
				windowUserId = nil
				AcceptRequest:FireServer()
				continue
			end

			-- Key the window by non-bot participant so a back-to-back trade resets the timer (no trade id exposed)
			local p1, p2 = ts.Player1, ts.Player2
			local other = (p1 and p1.Player and p1.Player.UserId == getgenv().botId)
					and p2
				or p1
			local currentUserId = (other and other.Player and other.Player.UserId) or nil
			if windowUserId ~= currentUserId then
				windowUserId = currentUserId
				windowOpenSince = os.clock()
				orphanWatchSince = nil
			end

			-- Backstop: force-close regardless of the leg id (the flag gate below skips the orphan watchdog)
			if windowOpenSince and os.clock() - windowOpenSince >= MAX_TRADE_WINDOW_SECONDS then
				if getgenv().WebSocketModule then
					getgenv().WebSocketModule.logEvent("warn", "[TRADE] Auto-accept watchdog: trade window exceeded max lifetime, closing")
				end
				closeOrphanTrade()
				orphanWatchSince = nil
				windowOpenSince = nil
				windowUserId = nil
				continue
			end

			if currentLeg() ~= nil then
				orphanWatchSince = nil
				continue
			end

			if orphanWatchSince == nil then
				orphanWatchSince = os.clock()
			elseif os.clock() - orphanWatchSince >= ORPHAN_WATCHDOG_SECONDS then
				if getgenv().WebSocketModule then
					getgenv().WebSocketModule.logEvent("warn", "[TRADE] Auto-accept watchdog: orphan trade window detected, closing")
				end
				closeOrphanTrade()
				orphanWatchSince = nil
			end
		end
	end)
end

-- Handle state updates from server
local function handleStateUpdate(data)
	if data.type == "bot_state_update" then
		-- Assign unconditionally: JSON null becomes Lua nil, which clears the field. The backend
		-- always sends both, so an absent key can never silently clear the other leg.
		local prevTradeId = botState.currentBotTradeId
		local prevTransferId = botState.currentTransferId
		botState.currentBotTradeId = data.currentBotTradeId
		botState.currentTransferId = data.currentTransferId
		if getgenv().WebSocketModule then
			if prevTradeId ~= botState.currentBotTradeId then
				getgenv().WebSocketModule.logEvent("info", "[TRADE] currentBotTradeId: " .. tostring(prevTradeId) .. " -> " .. tostring(botState.currentBotTradeId))
			end
			if prevTransferId ~= botState.currentTransferId then
				getgenv().WebSocketModule.logEvent("info", "[TRADE] currentTransferId: " .. tostring(prevTransferId) .. " -> " .. tostring(botState.currentTransferId))
			end
		end
	end
end

-- Trade Event Handlers (Bot just reports events to API)

-- Handle trade start
local function handleTradeStart(data: any)
	botState.currentBotTradeId = nil
	botState.currentTransferId = nil
	botState.lastTradeSnapshot = nil -- discard any snapshot from the previous trade
	botState.botInventoryBaseline = nil

	local Player1 = data.Player1.Player
	local Player2 = data.Player2.Player

	-- Determine which player is the user (not the bot)
	local user = Player1.UserId == getgenv().botId and Player2 or Player1

	local userInventory = getUserInventoryFromGame(user)
	local botInventory, botInventoryDebug = getUserInventorySnapshot(LocalPlayer)

	-- Captured outside the socket guard on purpose: it is the only baseline a post-crash
	-- reconciliation has to diff a live inventory read against, and the accept aborts without it.
	botState.botInventoryBaseline = botInventory

	-- Send trade start event to API with all relevant data
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.logEvent("info", "[TRADE] Trade started with " .. user.Name .. " (" .. user.UserId .. ")")
		getgenv().WebSocketModule.sendWSMessage("trade_started", {
			botId = tostring(getgenv().botId),
			userId = tostring(user.UserId),
			username = user.Name,
			gameData = {
				userInventory = userInventory,
				botInventory = botInventory,
				botInventoryDebug = botInventoryDebug,
			},
		})
	end
end

-- Format an offer array (e.g. from tradeState.Player1.Offer) into API shape
local function formatOffer(offer: any): { any }
	local items = {}
	if offer then
		for i = 1, #offer do
			local item = offer[i]
			items[i] = {
				name = item[1],
				quantity = item[2],
				category = item[3],
			}
		end
	end
	return items
end

-- Handle trade updates
local function handleTradeUpdate(data: any)
	local user
	local bot
	if data.Player1.Player.UserId == LocalPlayer.UserId then
		user = data.Player2
		bot = data.Player1
	else
		user = data.Player1
		bot = data.Player2
	end

	local userItems = formatOffer(user.Offer)
	local botItems = formatOffer(bot.Offer)

	-- Cache latest state for use on completion (GetTradeStatus is unavailable then)
	botState.lastTradeSnapshot = {
		userId = tostring(user.Player.UserId),
		username = user.Player.Name,
		userItems = userItems,
		botItems = botItems,
	}

	-- Verbose only: print("[TRADE] User updated trade with " .. #userItems .. " items")

	-- Send trade update event to API
	if getgenv().WebSocketModule then
		local botTradeId, transferId = legFields(waitForLeg())
		getgenv().WebSocketModule.sendWSMessage("trade_updated", {
			botId = tostring(getgenv().botId),
			botTradeId = botTradeId,
			transferId = transferId,
			userId = tostring(user.Player.UserId),
			userItems = userItems,
			botItems = botItems,
		})
	end
end

-- Handle trade accept
local function handleTradeAccept(complete: boolean, receivedItems: any?)
	if complete then
		-- Trade completed
		-- Capture state before any yields (waitForLeg can yield up to 5s)
		local leg = currentLeg()
		local snapshot = botState.lastTradeSnapshot
		local formattedReceivedItems = receivedItems and formatOffer(receivedItems) or nil
		local tradeItems = snapshot and { userItems = snapshot.userItems, botItems = snapshot.botItems } or nil

		-- The items have moved. Settle BEFORE waitForLeg's 5s spin and before the WS send: the
		-- journal resolves its own id and never needs botState, which a reauth or a timeout cancel may
		-- already have cleared. It must never abort this handler — the items are already gone.
		if getgenv().SettlementJournalModule then
			local settled, err = pcall(getgenv().SettlementJournalModule.markSettled, leg, formattedReceivedItems)
			if not settled and getgenv().WebSocketModule then
				getgenv().WebSocketModule.logEvent("error", "[TRADE] markSettled raised for leg=" .. tostring(leg and leg.id) .. ": " .. tostring(err))
			end
		elseif getgenv().WebSocketModule then
			getgenv().WebSocketModule.logEvent("error", "[TRADE] CRITICAL: items moved with no settlement journal module loaded")
		end

		local settledLeg = leg or waitForLeg()
		local botTradeId, transferId = legFields(settledLeg)

		if getgenv().WebSocketModule then
			local payload: any = {
				botId = tostring(getgenv().botId),
				botTradeId = botTradeId,
				transferId = transferId,
			}

			-- arg[2] contains items the bot received from the other player
			if formattedReceivedItems then
				payload.receivedItems = formattedReceivedItems
			end

			-- Attach cached trade state (userId + both sides' offers from last trade_updated)
			if snapshot then
				payload.userId = snapshot.userId
				payload.tradeItems = tradeItems
			end

			getgenv().WebSocketModule.sendWSMessage("trade_completed", payload)
			getgenv().WebSocketModule.logEvent("info", "[TRADE] Trade completed, botTradeId=" .. tostring(botTradeId) .. " transferId=" .. tostring(transferId))
		end

		clearLeg(leg)
		botState.lastTradeSnapshot = nil
		return
	end

	-- Send trade accept event to API for decision
	if getgenv().WebSocketModule then
		local _getTradeStatus: string, tradeState: TradeStatus = GetTradeStatus:InvokeServer()
		local user, bot = tradeState.Player2, tradeState.Player1
		if tradeState.Player1.Player.UserId == LocalPlayer.UserId then
			user, bot = tradeState.Player2, tradeState.Player1
		else
			user, bot = tradeState.Player1, tradeState.Player2
		end

		local userId = tostring(user.Player.UserId)
		local tradeItems = {
			userItems = formatOffer(user.Offer),
			botItems = formatOffer(bot.Offer),
		}

		local acceptLeg = waitForLeg()
		if not acceptLeg then
			-- Orphan trade: accept was attempted but server never adopted this window.
			-- Close it locally rather than sending an unroutable message.
			getgenv().WebSocketModule.logEvent("warn", "[TRADE] Orphan trade: accept attempted without a leg id for userId=" .. userId .. ". Closing trade window.")
			local closed = closeOrphanTrade()
			if not closed then
				getgenv().WebSocketModule.logEvent("error", "[TRADE] closeOrphanTrade failed: trade window may still be open for userId=" .. userId)
			end
			return
		end

		local botTradeId, transferId = legFields(acceptLeg)
		getgenv().WebSocketModule.sendWSMessage("trade_accept_requested", {
			botId = tostring(getgenv().botId),
			botTradeId = botTradeId,
			transferId = transferId,
			userId = userId,
			tradeItems = tradeItems,
		})
	end
end

-- Handle trade decline
local function handleTradeDecline()
	local leg = currentLeg()
	local botTradeId, transferId = legFields(leg)

	-- No journal delete here: the Lua never deletes on its own initiative. The backend resolves a
	-- pending entry from trade_cancelled, in-window, while the baseline is still valid.

	-- Send trade decline event to API
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.sendWSMessage("trade_cancelled", {
			botId = tostring(getgenv().botId),
			botTradeId = botTradeId,
			transferId = transferId,
		})
		getgenv().WebSocketModule.logEvent("info", "[TRADE] Trade cancelled, botTradeId=" .. tostring(botTradeId) .. " transferId=" .. tostring(transferId))
	end

	clearLeg(leg)
	botState.lastTradeSnapshot = nil
end

local function sendTradeRequest(playerName: string): boolean
	local player = findPlayerByName(playerName)
	if player then
		SendRequest:InvokeServer(player)
		return true
	end
	return false
end

-- Set up trade event handlers
local function setupTradeHandlers()
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.handleStateUpdate = handleStateUpdate
	end

	-- Disconnect existing handlers
	repeat
		task.wait(0.1)
	until StartTrade.OnClientEvent ~= nil

	for _, connection in pairs(getconnections(StartTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(UpdateTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(AcceptTrade.OnClientEvent)) do
		connection:Disconnect()
	end
	for _, connection in pairs(getconnections(DeclineTrade.OnClientEvent)) do
		connection:Disconnect()
	end

	-- Set up new handlers
	StartTrade.OnClientEvent:Connect(handleTradeStart)
	UpdateTrade.OnClientEvent:Connect(handleTradeUpdate)
	AcceptTrade.OnClientEvent:Connect(handleTradeAccept)
	DeclineTrade.OnClientEvent:Connect(handleTradeDecline)
end

-- Live trade context for the settlement journal (botState is file-local)
local function getTradeContext(): any
	return {
		leg = currentLeg(),
		snapshot = botState.lastTradeSnapshot,
		baseline = botState.botInventoryBaseline,
	}
end

-- The live Roblox trade window, not the API's currentBotTradeId (a reauth nulls that out). An
-- indeterminate read counts as open: the journal only ever uses this to decide whether it is safe
-- to hand a pending entry to the backend.
local function isTradeWindowOpen(): boolean
	local ok, _status, tradeState = pcall(GetTradeStatus.InvokeServer, GetTradeStatus)
	if not ok then return true end
	return tradeState ~= nil and tradeState.Player1 ~= nil
end

-- Export functions
getgenv().TradeHandlerModule = {
	startAutoAcceptLoop = startAutoAcceptLoop,
	setupTradeHandlers = setupTradeHandlers,
	getUserInventoryFromGame = getUserInventoryFromGame,
	sendTradeRequest = sendTradeRequest,
	getTradeContext = getTradeContext,
	isTradeWindowOpen = isTradeWindowOpen,
}
