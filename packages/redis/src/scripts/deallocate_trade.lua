-- Reverse an allocation's reservations and load (cancel path + persist-rollback).
-- Floor at 0 — a double-release would otherwise go negative and allocate_trade
-- reads available = inventory - in_progress, fabricating stock. Returns the count
-- floored so a post-deploy hit flags a still-live double-release.
local allocation = cjson.decode(ARGV[1])
local clamped = 0

for botId, alloc in pairs(allocation) do
	for _, item in ipairs(alloc.items) do
		local key = (item.tradeRole == "APP")
			and "bot:" .. botId .. ":in_progress_app"
			or "bot:" .. botId .. ":in_progress_user"
		local v = redis.call("HINCRBY", key, item.itemDetailsId, -item.quantity)
		if v < 0 then
			clamped = clamped + 1
		end
		-- Delete rather than write back a 0. Every reader already treats absent as
		-- zero (allocate_trade's `or "0"`, parseHash's `?? 0`), and a retained zero
		-- is a permanent tombstone — they had grown to ~76% of every fan-out read.
		if v <= 0 then
			redis.call("HDEL", key, item.itemDetailsId)
		end
	end
	local load = tonumber(redis.call("ZINCRBY", "bots:load", -1, botId))
	if load < 0 then
		redis.call("ZADD", "bots:load", 0, botId)
		clamped = clamped + 1
	end
end

return cjson.encode({ clamped = clamped })
