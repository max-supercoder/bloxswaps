--!strict
-- Settlement Journal Module — durable, on-device record that a trade's items physically moved.
-- The executor is the only party that witnesses the item move, so the record is written here:
-- it survives a bot API crash, a deploy, a lost WebSocket frame, and a Roblox restart.
-- The backend reconciles these files (settlement_replay) and is the ONLY thing allowed to delete
-- one (delete_settlement). This module never deletes on its own initiative.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

-- Executor workspace-relative. One file per leg: bloxswaps_settlements/<botTradeId>.json for a user
-- trade, bloxswaps_settlements/transfer_<transferId>.json for an inter-bot handover transfer. The
-- two ids come from different autoincrement tables, so one namespace would let a transfer overwrite
-- the witness of a real user trade — the exact loss this module exists to prevent. Files written
-- before transfers existed carry no kind and are read as trades.
local SETTLEMENT_JOURNAL_DIR = "bloxswaps_settlements"
-- Seconds between replay sweeps
local SETTLEMENT_REPLAY_INTERVAL = 60
-- Seconds after (re)auth before the sweep runs. The backend sets ws.id asynchronously on its
-- per-bot queue, so a replay sent right after on_connect is silently dropped.
local SETTLEMENT_REPLAY_BOOT_DELAY = 10

local replayLoopActive = false
local replaySweepActive = false
-- The leg the bot last fired AcceptTrade for, as { kind, id }. botState's ids are cleared out from
-- under us by a reauth or a timeout cancel mid-accept, so the journal keeps its own authority.
local lastPendingLeg: any? = nil

-- Executor filesystem globals are optional — probe every one of them (a bare call to a missing
-- global raises, which would kill the accept path). All seven together: a journal that cannot be
-- listed, read or deleted can never be reconciled.
local function hasFileSystem(): boolean
	return not not (writefile and readfile and listfiles and isfile and delfile and makefolder and isfolder)
end

local function logEvent(level: string, message: string)
	if getgenv().WebSocketModule then
		getgenv().WebSocketModule.logEvent(level, "[SETTLEMENT] " .. message)
	end
end

local function isTransfer(leg: any?): boolean
	return leg ~= nil and leg.kind == "transfer"
end

local function entryPath(leg: any): string
	local prefix = isTransfer(leg) and "transfer_" or ""
	return SETTLEMENT_JOURNAL_DIR .. "/" .. prefix .. tostring(leg.id) .. ".json"
end

-- An entry on disk names its own leg. `kind` is absent on files written before transfers existed.
local function entryLeg(entry: any): any?
	if entry.kind == "transfer" then
		if type(entry.transferId) ~= "number" then return nil end
		return { kind = "transfer", id = entry.transferId }
	end
	if type(entry.botTradeId) ~= "number" then return nil end
	return { kind = "trade", id = entry.botTradeId }
end

local function readEntry(leg: any): any?
	local success, entry = pcall(function()
		local path = entryPath(leg)
		if not isfile(path) then return nil end
		return HttpService:JSONDecode(readfile(path))
	end)

	if not success then
		logEvent("warn", "Failed to read entry " .. entryPath(leg) .. ": " .. tostring(entry))
		return nil
	end

	return entry
end

-- The filesystem probe passes on a bot whose disk is full — the globals exist, the writes just fail.
-- Such a bot would keep taking trades and moving items with no durable witness, so ask the API to
-- restart it: a transient write failure heals, and a real one flaps loudly instead of dying quietly.
-- disconnect_modal is the existing restart channel (-> botService.restartBot); `reason` carries why.
local function requestRestart(reason: string)
	logEvent("error", "CRITICAL: journal write failed, restarting the bot: " .. reason)
	if not getgenv().WebSocketModule then return end

	getgenv().WebSocketModule.sendWSMessage("disconnect_modal", {
		reason = "settlement_journal_write_failed",
		title = "Settlement journal write failed",
		body = reason,
	})
end

-- Raises on any failure. writePending relies on that to abort the accept before the items move.
local function writeEntry(entry: any)
	local leg = entryLeg(entry)
	if not leg then error("[SETTLEMENT] Refusing to write an entry with no leg id") end
	local path = entryPath(leg)

	local ok, err = pcall(function()
		if not isfolder(SETTLEMENT_JOURNAL_DIR) then makefolder(SETTLEMENT_JOURNAL_DIR) end
		writefile(path, HttpService:JSONEncode(entry))
	end)

	-- writefile is not documented to raise on a failed write, so confirm the file actually landed
	if not ok or not isfile(path) then
		requestRestart(path .. ": " .. tostring(err))
		error("[SETTLEMENT] journal write failed: " .. path)
	end
end

-- An empty baseline is legitimate (a drained bot) and a failed read is survivable: only a `pending`
-- entry could ever be diffed against a baseline, and a pending entry is never auto-credited — it
-- alerts. Blocking the accept over it would cost real trades to protect a diagnostic.
local function captureBaseline(context: any): any
	local baseline = context and context.baseline
	if baseline then return baseline end
	if not getgenv().TradeHandlerModule then return nil end

	return getgenv().TradeHandlerModule.getUserInventoryFromGame(Players.LocalPlayer)
end

-- Only the trade's own items are ever read back out of the baseline, so every other stack the bot
-- holds is dead weight in a file written on the accept path.
--
-- Match on NAME ALONE, not name:category. The two sides speak different vocabularies: an offer item
-- carries MM2's own category ("Weapons") while an inventory entry carries findItemType's ("Knife"),
-- so keying on the pair matches nothing and silently trims the baseline to empty. The trim is only a
-- filter — keeping a stray extra row costs nothing, dropping the right one costs everything.
local function trimBaseline(baseline: any, expectedUserItems: any, expectedBotItems: any): any
	if not baseline then return {} end

	local wanted: { [string]: boolean } = {}
	for _, expected in ipairs({ expectedUserItems, expectedBotItems }) do
		for _, item in ipairs(expected) do
			wanted[tostring(item.name)] = true
		end
	end

	local trimmed = {}
	for _, item in ipairs(baseline) do
		if wanted[tostring(item.inGameName)] then table.insert(trimmed, item) end
	end

	return trimmed
end

local function buildEntry(leg: any, context: any): any
	local snapshot = context and context.snapshot
	local expectedUserItems = snapshot and snapshot.userItems or {}
	local expectedBotItems = snapshot and snapshot.botItems or {}

	return {
		kind = leg.kind,
		botTradeId = not isTransfer(leg) and leg.id or nil,
		transferId = isTransfer(leg) and leg.id or nil,
		botId = tostring(getgenv().botId),
		userId = snapshot and snapshot.userId or "",
		username = snapshot and snapshot.username or "",
		expectedUserItems = expectedUserItems,
		expectedBotItems = expectedBotItems,
		botInventoryBaseline = trimBaseline(captureBaseline(context), expectedUserItems, expectedBotItems),
		ts = os.time(),
	}
end

-- Called immediately before the bot fires AcceptTrade. THROWS on any failure so the accept is
-- aborted: if we cannot write the witness, we must not move the items.
local function writePending(context: any)
	if not hasFileSystem() then error("[SETTLEMENT] Executor has no filesystem API — refusing to accept with no witness") end
	local leg = context and context.leg
	if type(leg) ~= "table" or type(leg.id) ~= "number" then
		error("[SETTLEMENT] Refusing to accept with no leg id — nothing could reconcile it")
	end

	local entry = buildEntry(leg, context)
	entry.state = "pending"

	writeEntry(entry)
	lastPendingLeg = leg
end

-- Called once the items have provably moved (AcceptTrade.OnClientEvent complete = true). NEVER
-- throws: the items are already gone, so aborting the caller helps nobody — it logs loudly instead.
-- botTradeId may be nil: a reauth or a timeout cancel can clear the API's flag mid-accept, so the
-- leg this module itself last wrote a pending entry for is the fallback authority. It can never be
-- the wrong leg — writePending is the only thing that precedes AcceptTrade:FireServer.
local function markSettled(leg: any?, receivedItems: any?)
	if not hasFileSystem() then
		logEvent("error", "CRITICAL: items moved but the executor has no filesystem API — no settled witness")
		return
	end

	local settleLeg = leg or lastPendingLeg
	if type(settleLeg) ~= "table" or type(settleLeg.id) ~= "number" then
		logEvent("error", "CRITICAL: items moved but there is no leg id to settle against — no settled witness")
		return
	end

	local entry = readEntry(settleLeg)
	if not entry then
		-- The pending write never landed. Rebuild from live state so the settlement is still witnessed.
		logEvent("error", "No pending entry for " .. entryPath(settleLeg) .. ", rebuilding from live trade state")
		local context = getgenv().TradeHandlerModule and getgenv().TradeHandlerModule.getTradeContext()
		entry = buildEntry(settleLeg, context)
	end

	entry.state = "settled"
	entry.settledTs = os.time()
	if receivedItems then entry.receivedItems = receivedItems end

	local success, err = pcall(writeEntry, entry)
	if not success then
		logEvent("error", "CRITICAL: items moved for " .. entryPath(settleLeg) .. " but the settled entry failed to write: " .. tostring(err))
	end
end

-- The ONLY delete in the Lua, and it is reachable solely from the delete_settlement bot action —
-- i.e. the backend deleting after it has credited or verified the leg. Idempotent: a missing file
-- is success. Raises if the executor fails the delete.
local function deleteEntry(leg: any)
	if not hasFileSystem() then return end
	if type(leg) ~= "table" or type(leg.id) ~= "number" then error("[SETTLEMENT] deleteEntry needs a leg id") end

	local path = entryPath(leg)
	if not isfile(path) then return end

	delfile(path)
end

-- Fresh table per send — sendWSMessage mutates the table it is given
local function sendReplay(entry: any)
	getgenv().WebSocketModule.sendWSMessage("settlement_replay", {
		state = entry.state,
		kind = entry.kind or "trade",
		botTradeId = entry.botTradeId,
		transferId = entry.transferId,
		userId = entry.userId,
		username = entry.username,
		expectedUserItems = entry.expectedUserItems,
		expectedBotItems = entry.expectedBotItems,
		-- A settled entry is trusted without a baseline, so only a pending one carries it
		botInventoryBaseline = entry.state == "pending" and entry.botInventoryBaseline or nil,
		receivedItems = entry.receivedItems,
		ts = entry.ts,
	})
end

-- writefile is not atomic and sUNC has no rename, so a torn file is possible. It may still be the
-- only witness of an irreversible item move — never delete it, never silently skip it forever.
-- Only the name goes over the wire: the backend pulls the raw bytes over ADB, which still works on
-- a file torn badly enough to fail readfile here.
-- The file name is all there is to go on for a torn file, so the kind comes from its prefix.
local function reportCorrupt(name: string, reason: string)
	logEvent("error", "CORRUPT journal file " .. name .. ": " .. reason)
	local transferId = tonumber(string.match(name, "^transfer_(%d+)"))
	getgenv().WebSocketModule.sendWSMessage("settlement_corrupt", {
		kind = transferId and "transfer" or "trade",
		botTradeId = not transferId and tonumber(string.match(name, "^(%d+)")) or nil,
		transferId = transferId,
		file = name,
		reason = reason,
	})
end

-- Fail safe: with no trade handler loaded we cannot see the window, so treat it as open.
local function isTradeWindowOpen(): boolean
	if not getgenv().TradeHandlerModule then return true end
	return getgenv().TradeHandlerModule.isTradeWindowOpen()
end

-- Fire-and-forget: files are deleted only when the backend confirms, so a dropped replay
-- self-heals on the next sweep.
local function replayAll()
	if not hasFileSystem() then return end
	if not getgenv().WebSocketModule then return end
	-- A flapping socket stacks boot sweeps on top of the 60s loop — one sweep at a time is enough.
	if replaySweepActive then return end
	replaySweepActive = true

	local listed, files = pcall(listfiles, SETTLEMENT_JOURNAL_DIR)
	if not listed or type(files) ~= "table" then
		replaySweepActive = false
		return
	end

	local windowOpen = isTradeWindowOpen()

	for _, listedPath in ipairs(files) do
		-- listfiles returns whole paths and sUNC does not specify the separator — rebuild from the basename
		local name = string.match(tostring(listedPath), "([^/\\]+)$")
		local path = name and SETTLEMENT_JOURNAL_DIR .. "/" .. name

		-- listfiles returns folders too, and readfile raises on a folder
		if name and path and isfile(path) then
			local decoded, entry = pcall(function()
				return HttpService:JSONDecode(readfile(path))
			end)

			if not decoded or type(entry) ~= "table" or entryLeg(entry) == nil then
				reportCorrupt(name, "unreadable or malformed: " .. tostring(entry))
			elseif entry.state ~= "pending" and entry.state ~= "settled" then
				reportCorrupt(name, "unknown state " .. tostring(entry.state))
			elseif entry.state == "settled" or not windowOpen then
				-- A pending entry under an OPEN window may still settle — replaying it would hand the
				-- backend a trade that has not finished. It is left alone; the next sweep retries it.
				sendReplay(entry)
			end
		end
	end

	replaySweepActive = false
end

-- Sweep once after (re)auth: a bot that was down did no trades while dead, so its baselines are
-- still valid when it comes back.
local function scheduleReplay()
	if not hasFileSystem() then return end

	task.delay(SETTLEMENT_REPLAY_BOOT_DELAY, replayAll)
end

local function startReplayLoop()
	if not hasFileSystem() then
		logEvent("warn", "Executor has no filesystem API — settlement journal disabled")
		return
	end
	if replayLoopActive then return end
	replayLoopActive = true

	task.spawn(function()
		-- The boot sweep is owned by scheduleReplay (called on every auth), so wait first
		while replayLoopActive do
			task.wait(SETTLEMENT_REPLAY_INTERVAL)
			replayAll()
		end
	end)
end

getgenv().SettlementJournalModule = {
	isAvailable = hasFileSystem,
	writePending = writePending,
	markSettled = markSettled,
	deleteEntry = deleteEntry,
	scheduleReplay = scheduleReplay,
	startReplayLoop = startReplayLoop,
}
