local v_u_1 = game:GetService("ReplicatedStorage"):WaitForChild("SharedModules"):WaitForChild("ContentPacks")
local v_u_2 = require(game.ReplicatedFirst.Load.LoadTimers)
local v_u_3 = require(game.ReplicatedStorage.Fsys).load("GeneratedItems")
local v_u_4 = {
	["pets"] = {},
	["toys"] = {},
	["food"] = {},
	["gifts"] = {},
	["roleplay"] = {},
	["stickers"] = {},
	["strollers"] = {},
	["transport"] = {},
	["pet_accessories"] = {}
}
local v_u_5 = {
	["Pets"] = true,
	["Toys"] = true,
	["Food"] = true,
	["Gifts"] = true,
	["Roleplay"] = true,
	["Stickers"] = true,
	["Strollers"] = true,
	["Transport"] = true,
	["PetAccessories"] = true
}
(function() -- name: init
	-- upvalues: (copy) v_u_4, (copy) v_u_1, (copy) v_u_5, (copy) v_u_2, (copy) v_u_3
	local v_u_6 = {}
	local function v9(p7) -- name: add_entries
		-- upvalues: (copy) v_u_6, (ref) v_u_4
		for _, v8 in p7 do
			if v_u_6[v8.kind] then
				error((("Two entries have the same kind: %*"):format(v8.kind)))
			else
				v_u_6[v8.kind] = true
			end
			if not v8.typechecked then
				error((("%* was not properly typechecked. Make sure you\'re using EntryHelper.lua"):format(v8.kind)))
			end
			v_u_4[v8.category][v8.kind] = v8
		end
	end
	for _, v10 in v_u_1:GetChildren() do
		local v11 = v10:FindFirstChild("InventorySubDB")
		if v11 then
			for _, v12 in v11:GetChildren() do
				if v_u_5[v12.Name] then
					local v13 = v_u_2.start_misc_timer((("081_inventory_db_%*_%*"):format(v10.Name, v12.Name)))
					local v14 = require(v12)
					v13()
					v9(v14)
				end
			end
		end
	end
	for _, v15 in v_u_3 do
		v9((v15(v_u_4)))
	end
end)()
return v_u_4
