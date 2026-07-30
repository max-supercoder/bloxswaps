-- Get the request
local request = cjson.decode(ARGV[1])

-- Atomic gate inside the script closes the TOCTOU window that parallel /trades requests were exploiting.
local userLockKey = "user:" .. request.userId .. ":trade_lock"
if redis.call("SET", userLockKey, "1", "NX", "PX", request.validityMs) == false then
	return cjson.encode({ success = false, error = "There is already a trade in progress. Cancel it to create a new trade" })
end

-- Release the user lock on post-acquisition failures so the user isn't stranded for the TTL.
local function failAndUnlock(message)
	redis.call("DEL", userLockKey)
	return cjson.encode({ success = false, error = message })
end

-- Get the set of registered bots (different from the bots that are live and able to trade with)
local registeredBots = redis.call("SMEMBERS", "bots:registered")
-- If there are no registered bots, we can't allocate
if #registeredBots == 0 then
	return failAndUnlock("No registered bots")
end

-- Get the bots sorted by load
local sortedBots = redis.call("ZRANGE", "bots:load", 0, -1)
-- Stores bots that are live sorted by ascending current load
local liveBots = {}
for _, botId in ipairs(sortedBots) do
	if redis.call("SISMEMBER", "bots:live", botId) == 1 then
		table.insert(liveBots, botId)
	end
end

-- If there are no current live bots, can't allocate
if #liveBots == 0 then
	return failAndUnlock("No live bots to trade with")
end

local botAllocations = {}
local executionOrderCounter = 1
-- The bot that will receive the user's items. The first bot we allocate any
-- APP item to, falling back to the least-loaded live bot if there are no APP items.
local firstAllocatedBotId = nil

-- Initialise an allocation table in the bot allocations if there isn't already one
local function initBotIfNeeded(botId)
	if not botAllocations[botId] then
		botAllocations[botId] = {
			executionOrder = executionOrderCounter,
			items = {},
		}
		executionOrderCounter = executionOrderCounter + 1
	end
end

-- An MM2 trade window holds at most 4 items per side, and each bot-trade is one window, so a single bot
-- can only give this many distinct items. Cap distinct APP items per bot so a many-item withdrawal spreads
-- across more bots instead of overfilling one bot's window (which the game can't fulfil).
local MAX_APP_ITEMS_PER_BOT = 4
local botAppItemCount = {}

-- Loop through all items that are being given by bots, and try to allocate the user to trade with bots that have these items
-- Prioritise trading with bots that have these items by lowest load first. Only allow trading with live bots.
for _, item in ipairs(request["appItems"]) do
	-- The number of this item that we need to still deliver to the user from bots
	local remainingToFind = item.quantity
	-- Loop through all bots, trying to find bots that have this item in their inventory and haven't already promised this item to
	-- someone else in another in progress trade. Keep going until the number of this item we need has been fulfilled.
	for _, botId in ipairs(liveBots) do
		if remainingToFind <= 0 then
			break
		end
		-- Skip a bot already giving the max distinct items its single trade window can hold
		if (botAppItemCount[botId] or 0) < MAX_APP_ITEMS_PER_BOT then
			-- The number of this item that the bot currently holds in its inventory
			local botInventory = tonumber(redis.call("HGET", "bot:" .. botId .. ":inventory", item.itemDetailsId) or "0")
			-- The number of this item that the bot has promised to give in other in progress trades
			local botInProgressApp =
				tonumber(redis.call("HGET", "bot:" .. botId .. ":in_progress_app", item.itemDetailsId) or "0")
			-- The net number of this item that the bot can give right now
			local botAvailable = botInventory - botInProgressApp

			-- If the bot has some available to give, allocate these to this trade
			if botAvailable > 0 then
				local allocateQuantity = math.min(remainingToFind, botAvailable)

				initBotIfNeeded(botId)
				firstAllocatedBotId = firstAllocatedBotId or botId

				table.insert(botAllocations[botId].items, {
					itemDetailsId = item.itemDetailsId,
					quantity = allocateQuantity,
					tradeRole = "APP",
				})

				botAppItemCount[botId] = (botAppItemCount[botId] or 0) + 1
				remainingToFind = remainingToFind - allocateQuantity
			end
		end
	end

	if remainingToFind > 0 then
		return failAndUnlock("Insufficient available inventory for item " .. item.itemDetailsId)
	end
end

-- If the trade has no APP items, no bot was picked above; default to the
-- least-loaded live bot so we still have somewhere to put the user's items.
firstAllocatedBotId = firstAllocatedBotId or liveBots[1]
initBotIfNeeded(firstAllocatedBotId)

-- Loop through all items the user is trying to give us. For each item, check that the quantity that we hold of this item across all bots
-- plus the quantity of this item promised to us in progress trades plus the quantity we are receiving of the item in this trade won't
-- cause us to exceed our stock limit.
for _, item in ipairs(request.userItems) do
	local totalFutureInventory = 0

	-- Iterate through registered bots to calculate total future inventory
	for i = 1, #registeredBots do
		local botId = registeredBots[i]
		local botInventory = tonumber(redis.call("HGET", "bot:" .. botId .. ":inventory", item.itemDetailsId) or "0")
		local botInProgressUserItems =
			tonumber(redis.call("HGET", "bot:" .. botId .. ":in_progress_user", item.itemDetailsId) or "0")

		totalFutureInventory = totalFutureInventory + botInventory + botInProgressUserItems
	end

	if (totalFutureInventory + item.quantity) > item.itemDetails.stockLimit then
		return failAndUnlock("Stock limit exceeded for item: " .. item.itemDetailsId)
	end

	table.insert(botAllocations[firstAllocatedBotId].items, {
		itemDetailsId = item.itemDetailsId,
		quantity = item.quantity,
		tradeRole = "USER",
	})
end

-- We don't have any errors in allocation, so we can commit this allocation to redis
for botId, allocData in pairs(botAllocations) do
	for _, item in ipairs(allocData.items) do
		if item.tradeRole == "APP" then
			redis.call("HINCRBY", "bot:" .. botId .. ":in_progress_app", item.itemDetailsId, item.quantity)
		else
			redis.call("HINCRBY", "bot:" .. botId .. ":in_progress_user", item.itemDetailsId, item.quantity)
		end
	end
	redis.call("ZINCRBY", "bots:load", 1, botId)
end

-- Return the JSON of our committed allocation
return cjson.encode({
	success = true,
	allocation = botAllocations,
})
