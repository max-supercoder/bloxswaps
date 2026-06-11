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
	redis.call("HINCRBY", invKey, item.itemDetailsId, delta)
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
			redis.call("HSET", key, item.itemDetailsId, 0)
			clamped = clamped + 1
		end
	end
	local load = tonumber(redis.call("ZINCRBY", "bots:load", -1, input.botId))
	if load < 0 then
		redis.call("ZADD", "bots:load", 0, input.botId)
		clamped = clamped + 1
	end
end

return cjson.encode({ applied = true, clamped = clamped })
