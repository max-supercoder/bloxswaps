local v_u_1 = game:GetService("Players")
local v2 = require(game.ReplicatedStorage:WaitForChild("Fsys")).load
local v_u_3 = v2("RouterClient")
local v4 = v2("Signal")
local v_u_5 = v2("TableUtil")
local v_u_6 = v2("Debug").create_log()
local v_u_7 = v2("package:Promise")
local v_u_8 = v2("new:StreamingHelper")
local v_u_9 = require(game.ReplicatedFirst.Load.LoadTimers)
local v_u_10 = {}
local v_u_11 = {}
local v_u_12 = nil
local v_u_13 = {}
local v_u_14 = nil
local v_u_15 = false
local v_u_16 = {}
local v_u_17 = {}
local v_u_18 = {}
local v_u_21 = {
	["vehicle"] = function(p19) -- name: deserialize_instance
		-- upvalues: (copy) v_u_8
		local v20 = v_u_8.await(p19)
		if v20 and v20:GetAttribute("DescendantCount") ~= nil then
			v_u_8.await_matching_descendant_count(v20)
		end
		return v20
	end
}
v_u_10.DataChangedEvent = v4.new()
local function v_u_27(p22, p23, p24) -- name: deserialize_key_async
	-- upvalues: (copy) v_u_21, (ref) v_u_12, (copy) v_u_13
	local v25 = os.clock()
	local v26 = v_u_21[p23](p24)
	if v_u_12[p22] == nil or v_u_13[p22] and (v_u_13[p22][p23] and v25 < v_u_13[p22][p23]) then
		return false, nil
	end
	if v_u_13[p22] == nil then
		v_u_13[p22] = {}
	end
	v_u_13[p22][p23] = v25
	return true, v26
end
local function v_u_36() -- name: download_all_server_data
	-- upvalues: (ref) v_u_12, (ref) v_u_14, (copy) v_u_3, (copy) v_u_21, (copy) v_u_27, (ref) v_u_15
	local v28, v29 = v_u_3.get_event("DataAPI/ReplicateInitData").OnClientEvent:Wait()
	v_u_12 = v28
	v_u_14 = v29
	for v_u_30, v_u_31 in v_u_12 do
		for v_u_32, v_u_33 in v_u_31 do
			if v_u_21[v_u_32] then
				v_u_31[v_u_32] = nil
				task.spawn(function()
					-- upvalues: (ref) v_u_27, (copy) v_u_30, (copy) v_u_32, (copy) v_u_33, (copy) v_u_31
					local v34, v35 = v_u_27(v_u_30, v_u_32, v_u_33)
					if v34 then
						v_u_31[v_u_32] = v35
					end
				end)
			end
		end
	end
	v_u_15 = true
end
local function v_u_44(p37, p38) -- name: on_predictions_updated
	-- upvalues: (copy) v_u_10, (copy) v_u_17, (copy) v_u_7
	local v39 = v_u_10.get(p37)
	if v39 ~= p38 then
		local v40 = {}
		if v_u_17[p37] then
			for _, v41 in pairs(v_u_17[p37]) do
				local v42 = v_u_7.promisify(v41)(game.Players.LocalPlayer, v39, p38)
				local v43 = warn
				table.insert(v40, v42:catch(v43))
			end
		end
		v_u_7.allSettled(v40):expect()
		v_u_10.DataChangedEvent:Fire(p37, v39)
	end
end
function v_u_10.predict(p45, p46) -- name: predict
	-- upvalues: (copy) v_u_10, (copy) v_u_18, (copy) v_u_44
	local v47 = v_u_10.get(p45)
	v_u_18[p45] = p46
	v_u_44(p45, v47)
end
function v_u_10.rollback_prediction(p48) -- name: rollback_prediction
	-- upvalues: (copy) v_u_10, (copy) v_u_18, (copy) v_u_44
	local v49 = v_u_10.get(p48)
	v_u_18[p48] = nil
	v_u_44(p48, v49)
end
function v_u_10.update(p50, p51) -- name: update
	DataChanged(game.Players.LocalPlayer.Name, p50, p51)
end
function v_u_10.update_server(p52, p53, p54) -- name: update_server
	DataChanged(p52.Name, p53, p54)
end
function v_u_10.get(p55) -- name: get
	-- upvalues: (copy) v_u_10
	return v_u_10.get_server(game.Players.LocalPlayer, p55)
end
function v_u_10.get_data() -- name: get_data
	-- upvalues: (ref) v_u_12
	return v_u_12
end
function v_u_10.get_server(p56, p57) -- name: get_server
	-- upvalues: (ref) v_u_15, (copy) v_u_18, (ref) v_u_12
	if not v_u_15 then
		repeat
			task.wait()
		until v_u_15
	end
	if v_u_18[p57] and p56 == game.Players.LocalPlayer then
		return v_u_18[p57]
	elseif v_u_12[p56.Name] then
		return v_u_12[p56.Name][p57]
	else
		return nil
	end
end
function v_u_10.predict_update_server(p_u_58, p_u_59, p60, p61) -- name: predict_update_server
	-- upvalues: (ref) v_u_12, (copy) v_u_10
	local v62 = p61 == nil and true or p61
	v_u_12[p_u_58.Name][p_u_59] = p60
	if v62 then
		spawn(function()
			-- upvalues: (ref) v_u_12, (copy) p_u_58, (copy) p_u_59, (ref) v_u_10
			v_u_12[p_u_58.Name][p_u_59] = v_u_10.get_server_latest(p_u_58, p_u_59)
		end)
	end
end
function v_u_10.server_dequeue(p63) -- name: server_dequeue
	-- upvalues: (ref) v_u_15, (ref) v_u_12, (copy) v_u_16
	if not v_u_15 then
		repeat
			wait(0.1)
		until v_u_15
	end
	local v64 = v_u_12[game.Players.LocalPlayer.Name].queue[p63]
	if not v64 then
		return nil
	end
	v_u_16[p63] = v_u_16[p63] or 1
	if not v64[v_u_16[p63]] then
		return nil
	end
	local v65 = v64[v_u_16[p63]]
	v_u_16[p63] = v_u_16[p63] + 1
	return v65
end
function v_u_10.get_server_latest(p66, p67) -- name: get_server_latest
	-- upvalues: (ref) v_u_15, (copy) v_u_3
	if not v_u_15 then
		repeat
			wait(0.1)
		until v_u_15
	end
	return v_u_3.get("DataAPI/GetServerLatest"):InvokeServer(p66, p67)
end
function v_u_10.get_server_constant(p68) -- name: get_server_constant
	-- upvalues: (copy) v_u_10
	return v_u_10.get(p68)
end
local v_u_69 = 0
function v_u_10.register_server_on_change_hook(p_u_70, p_u_71, p72) -- name: register_server_on_change_hook
	-- upvalues: (copy) v_u_17, (ref) v_u_69
	assert(p72, "No callback specified to register_server_on_change_hook. Args are as follows: key, hook_id, callback")
	v_u_17[p_u_70] = v_u_17[p_u_70] or {}
	v_u_69 = v_u_69 + 1
	if not p_u_71 then
		local v73 = v_u_69
		p_u_71 = tostring(v73)
	end
	v_u_17[p_u_70][p_u_71] = p72
	return function()
		-- upvalues: (ref) v_u_17, (copy) p_u_70, (copy) p_u_71
		v_u_17[p_u_70][p_u_71] = nil
	end
end
function v_u_10.register_callback(p74, p75) -- name: register_callback
	-- upvalues: (copy) v_u_10
	return v_u_10.register_server_on_change_hook(p74, nil, p75)
end
function v_u_10.register_callback_plus_existing(p76, p77) -- name: register_callback_plus_existing
	-- upvalues: (copy) v_u_10, (ref) v_u_12, (copy) v_u_7
	local v78 = v_u_10.register_server_on_change_hook(p76, nil, p77)
	for v79, _ in v_u_12 do
		local v80 = game.Players:FindFirstChild(v79)
		if v80 then
			local v81 = v_u_10.get_server(v80, p76)
			if v81 then
				v_u_7.promisify(p77)(v80, v81):catch(warn)
			end
		end
	end
	return v78
end
function v_u_10.register_server_constant_on_change_hook(p82, p83, p84) -- name: register_server_constant_on_change_hook
	-- upvalues: (copy) v_u_11, (ref) v_u_69
	v_u_11[p82] = v_u_11[p82] or {}
	v_u_69 = v_u_69 + 1
	local v85 = v_u_11[p82]
	if not p83 then
		local v86 = v_u_69
		p83 = tostring(v86)
	end
	v85[p83] = p84
end
function DataChanged(p87, p88, p89, p90) -- name: DataChanged
	-- upvalues: (copy) v_u_6, (ref) v_u_15, (ref) v_u_14, (ref) v_u_12, (copy) v_u_21, (copy) v_u_27, (copy) v_u_18, (copy) v_u_17, (copy) v_u_7, (copy) v_u_10
	v_u_6("Data Changed on Client:", p87, "| key:", p88, " | value:", p89)
	if not v_u_15 then
		repeat
			wait(0.1)
		until v_u_15
	end
	if p90 and p90 < v_u_14 then
		return
	else
		if p87 == "_ Global Store _" then
			p87 = game.Players.LocalPlayer.Name
		end
		local v91 = game.Players:FindFirstChild(p87)
		if v91 == nil then
			warn(("player_instance for player %s not found\n%s"):format(p87, debug.traceback()))
		else
			if v_u_12[p87] == nil then
				v_u_12[p87] = {}
			end
			if v_u_21[p88] then
				local v92
				v92, p89 = v_u_27(p87, p88, p89)
				if not v92 then
					return
				end
			end
			local v93
			if p87 == game.Players.LocalPlayer.Name and v_u_18[p88] then
				v93 = v_u_18[p88]
				v_u_18[p88] = nil
			else
				v93 = v_u_12[p87][p88]
			end
			v_u_12[p87][p88] = p89
			local v94 = {}
			if v_u_17[p88] then
				for _, v95 in pairs(v_u_17[p88]) do
					local v96 = v_u_7.promisify(v95)(v91, p89, v93)
					local v97 = warn
					table.insert(v94, v96:catch(v97))
				end
			end
			v_u_7.allSettled(v94):expect()
			if p87 == game.Players.LocalPlayer.Name then
				v_u_10.DataChangedEvent:Fire(p88, p89)
			end
		end
	end
end
local function v_u_104(p98, p99, p100) -- name: safe_partial_mutate
	-- upvalues: (ref) v_u_12, (copy) v_u_5
	local v101 = v_u_12[p98]
	for v102, v103 in pairs(p99) do
		if v102 == #p99 then
			v101[v103] = p100
		else
			v101[v103] = v_u_5.shallow_copy(v101[v103])
			v101 = v101[v103]
		end
	end
end
local function v_u_120(p105, p106) -- name: DataPartiallyChanged
	-- upvalues: (ref) v_u_15, (ref) v_u_14, (copy) v_u_6, (ref) v_u_12, (copy) v_u_18, (copy) v_u_104, (copy) v_u_17, (copy) v_u_7, (copy) v_u_10
	if not v_u_15 then
		repeat
			task.wait(0.1)
		until v_u_15
	end
	if p105 == "_ Global Store _" then
		p105 = game.Players.LocalPlayer.Name
	end
	local v107 = {}
	for _, v108 in p106 do
		if v108.set_timestamp < v_u_14 then
			v_u_6("Download time discrepency", v108.set_timestamp, v_u_14)
		else
			local v109 = v108.replicated_key_path[1]
			v107[v109] = v107[v109] or {}
			local v110 = v107[v109]
			table.insert(v110, v108)
		end
	end
	if next(v107) then
		if v_u_12[p105] == nil then
			v_u_12[p105] = {}
		end
		for v111, v112 in v107 do
			local v113
			if p105 == game.Players.LocalPlayer.Name and v_u_18[v111] then
				v113 = v_u_18[v111]
				v_u_18[v111] = nil
			else
				v113 = v_u_12[p105][v111]
			end
			for _, v114 in v112 do
				v_u_104(p105, v114.replicated_key_path, v114.serialized_partial_value)
			end
			local v115 = v_u_12[p105][v111]
			if v_u_17[v111] then
				local v116 = {}
				for _, v117 in pairs(v_u_17[v111]) do
					local v118 = v_u_7.promisify(v117)(game.Players:FindFirstChild(p105), v115, v113)
					local v119 = warn
					table.insert(v116, v118:catch(v119))
				end
				v_u_7.allSettled(v116):expect()
			end
			if p105 == game.Players.LocalPlayer.Name then
				v_u_10.DataChangedEvent:Fire(v111, v115)
			end
		end
	end
end
local function v_u_128(p121) -- name: clear_player_server_data
	-- upvalues: (ref) v_u_12, (copy) v_u_17, (copy) v_u_7, (copy) v_u_13
	if v_u_12[p121.Name] then
		for v122, v123 in pairs(v_u_12[p121.Name]) do
			if v_u_17[v122] then
				local v124 = {}
				for _, v125 in pairs(v_u_17[v122]) do
					local v126 = v_u_7.promisify(v125)(p121, nil, v123):timeout(60)
					local v127 = warn
					table.insert(v124, v126:catch(v127))
				end
				v_u_7.allSettled(v124):expect()
			end
		end
		v_u_12[p121.Name] = nil
		v_u_13[p121.Name] = nil
	end
end
local function v_u_132() -- name: hook_server_sided_info
	-- upvalues: (copy) v_u_9, (copy) v_u_6, (copy) v_u_1, (copy) v_u_36, (copy) v_u_3, (copy) v_u_120, (copy) v_u_128
	local v129, v130 = v_u_9.new_misc_consecutive_timers()
	v129("081_client_data_await_file_load")
	v_u_6("Waiting for load status to be \'done\'")
	while true do
		local v131 = v_u_1.LocalPlayer:GetAttribute("file_load_status")
		v_u_1.LocalPlayer:GetAttribute("file_load_status_retry")
		if v131 == "done" then
			break
		end
		task.wait()
	end
	v_u_6("Load status is \'done\'")
	v129("081_client_data_download_all_server_data")
	v_u_6("Downloading all server data")
	v_u_36()
	v_u_6("Server data downloaded")
	v129("081_client_data_late")
	v_u_3.get_event("DataAPI/DataChanged").OnClientEvent:connect(DataChanged)
	v_u_3.get_event("DataAPI/DataPartiallyChanged").OnClientEvent:connect(v_u_120)
	game.Players.PlayerRemoving:Connect(v_u_128)
	v130()
end
function v_u_10.init() -- name: init
	-- upvalues: (copy) v_u_132, (copy) v_u_3, (copy) v_u_10
	v_u_132()
	v_u_3.get("DebugAPI/DebugClient").OnClientInvoke = function(p133, p134)
		-- upvalues: (ref) v_u_10
		if p133 == "get_client_data" then
			return v_u_10.get(p134)
		else
			return nil
		end
	end
end
v_u_10.init()
return v_u_10
