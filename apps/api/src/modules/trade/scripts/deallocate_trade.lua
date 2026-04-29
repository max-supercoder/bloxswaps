-- Stringified bot allocation
local allocation = cjson.decode(ARGV[1])

-- Loop through every bot that was mutated in the allocation phase
for botId, botAllocation in pairs(allocation) do
	-- Reverse the in_progress item reservations
	for _, item in ipairs(botAllocation.items) do
		if item.tradeRole == "APP" then
			redis.call("HINCRBY", "item:" .. item.itemDetailsId .. ":in_progress_app", botId, -item.quantity)
		elseif item.tradeRole == "USER" then
			redis.call("HINCRBY", "item:" .. item.itemDetailsId .. ":in_progress_user", botId, -item.quantity)
		end
	end

	-- Reverse the bot load increment
	redis.call("ZINCRBY", "bots:load", -1, botId)
end

return true
