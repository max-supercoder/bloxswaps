-- Post-completion settlement: apply the bot inventory delta and optionally
-- release the in-progress reservation.
--
-- Idempotency marker prevents double-application if a bullmq retry lands after
-- a partial-success crash. TTL of 7 days bounds marker accumulation while
-- comfortably outlasting any realistic retry window.

local input = cjson.decode(ARGV[1])
local marker = "bot_trade:" .. input.botTradeId .. ":settled"

if redis.call("SET", marker, "1", "NX", "EX", 604800) == false then
	return cjson.encode({ applied = false, clamped = 0 })
end

local invKey = "bot:" .. input.botId .. ":inventory"
for _, item in ipairs(input.items) do
	local delta = (item.tradeRole == "APP") and -item.quantity or item.quantity
	local held = redis.call("HINCRBY", invKey, item.itemDetailsId, delta)
	-- Drop exhausted stock instead of leaving a 0 field (see deallocate_trade).
	-- Only at exactly 0 — a negative is an anomaly and stays visible.
	if held == 0 then
		redis.call("HDEL", invKey, item.itemDetailsId)
	end
end

-- Floor reservations at 0 — a double-release would otherwise go negative and
-- allocate_trade reads available = inventory - in_progress, fabricating stock.
local clamped = 0
if input.deallocate then
	for _, item in ipairs(input.items) do
		local key = (item.tradeRole == "APP")
			and "bot:" .. input.botId .. ":in_progress_app"
			or "bot:" .. input.botId .. ":in_progress_user"
		local v = redis.call("HINCRBY", key, item.itemDetailsId, -item.quantity)
		if v < 0 then
			clamped = clamped + 1
		end
		if v <= 0 then
			redis.call("HDEL", key, item.itemDetailsId)
		end
	end
	local load = tonumber(redis.call("ZINCRBY", "bots:load", -1, input.botId))
	if load < 0 then
		redis.call("ZADD", "bots:load", 0, input.botId)
		clamped = clamped + 1
	end
end

return cjson.encode({ applied = true, clamped = clamped })
