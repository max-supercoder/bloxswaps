-- Post-completion settlement: apply the bot inventory delta and optionally
-- release the in-progress reservation.
--
-- Idempotency marker prevents double-application if a bullmq retry lands after
-- a partial-success crash. TTL of 7 days bounds marker accumulation while
-- comfortably outlasting any realistic retry window.

local input = cjson.decode(ARGV[1])
local marker = "bot_trade:" .. input.botTradeId .. ":settled"

if redis.call("SET", marker, "1", "NX", "EX", 604800) == false then
	return cjson.encode({ applied = false })
end

local invKey = "bot:" .. input.botId .. ":inventory"
for _, item in ipairs(input.items) do
	local delta = (item.tradeRole == "APP") and -item.quantity or item.quantity
	redis.call("HINCRBY", invKey, item.itemDetailsId, delta)
end

if input.deallocate then
	for _, item in ipairs(input.items) do
		local key = (item.tradeRole == "APP")
			and "bot:" .. input.botId .. ":in_progress_app"
			or "bot:" .. input.botId .. ":in_progress_user"
		redis.call("HINCRBY", key, item.itemDetailsId, -item.quantity)
	end
	redis.call("ZINCRBY", "bots:load", -1, input.botId)
end

return cjson.encode({ applied = true })
