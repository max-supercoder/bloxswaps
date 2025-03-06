-- Saved by UniversalSynSaveInstance (Join to Copy Games) https://discord.gg/wx4ThpAsmw

-- Decompiler will be improved soon!
-- Decompiled with Konstant V2.1, a fast Luau decompiler made in Luau by plusgiant5 (https://discord.gg/wyButjTMhM)
-- Decompiled on 2025-03-05 06:34:43
-- Luau version 6, Types version 3
-- Time taken: 0.060642 seconds

local load_upvr = require(game.ReplicatedStorage:WaitForChild("Fsys")).load
local load_upvr_result1_upvr_3 = load_upvr("ClientData")
local var5_result1_upvr_8 = load_upvr("RouterClient")
local var5_result1_upvr_18 = load_upvr("XboxSupport")
local var5_result1_upvr_6 = load_upvr("TableUtil")
local var5_result1_upvr_4 = load_upvr("SharedConstants")
local var5_result1_upvr_14 = load_upvr("ServerType")
local var5_result1_upvr_10 = load_upvr("ItemDB")
local var5_result1_upvr_2 = load_upvr("package:Promise")
local var5_result1_upvr_16 = load_upvr("ColorThemeManager")
local var5_result1_upvr_17 = load_upvr("PlatformM")
local var5_result1_upvr_20 = load_upvr("TweenPromise")
local var5_result1_upvr_21 = load_upvr("SettingsHelper")
local var5_result1_upvr_11 = load_upvr("FriendsClient")
local var5_result1_upvr_5 = load_upvr("GroupRankHelper")
local var5_result1_upvr_19 = load_upvr("TradeLicenseHelper")
local var5_result1_upvr_3 = load_upvr("new:TestLabConfig")
local RunService_upvr = game:GetService("RunService")
local GuiService_upvr = game:GetService("GuiService")
local TextChatService_upvr = game:GetService("TextChatService")
local var25_upvr = not TextChatService_upvr:CanUserChatAsync(game.Players.LocalPlayer.UserId)
local any_GetTranslatorForPlayer_result1_upvr = game:GetService("LocalizationService"):GetTranslatorForPlayer(game.Players.LocalPlayer)
local var27 = load_upvr("Class")("TradeApp", load_upvr("UIBaseApp"))
local quick_chat_phrases_upvr = var5_result1_upvr_4.quick_chat_phrases
for _, v in quick_chat_phrases_upvr do
	v.text = any_GetTranslatorForPlayer_result1_upvr:Translate(workspace, v.text)
end
local tbl_32_upvr = {
	SlotsGridLayout = {
		compact = {
			CellPadding = UDim2.new(0, 5, 0, 5);
			CellSize = UDim2.new(0, 50, 0, 50);
		};
		loose = {
			CellPadding = UDim2.new(0, 6, 0, 6);
			CellSize = UDim2.new(0, 76, 0, 76);
		};
	};
	SlotsPadding = {
		compact = {
			PaddingTop = UDim.new(0, 5);
			PaddingBottom = UDim.new(0, 5);
			PaddingLeft = UDim.new(0, 5);
			PaddingRight = UDim.new(0, 5);
		};
		loose = {
			PaddingTop = UDim.new(0, 6);
			PaddingBottom = UDim.new(0, 6);
			PaddingLeft = UDim.new(0, 6);
			PaddingRight = UDim.new(0, 6);
		};
	};
	TagScale = {
		compact = 0.6578947368421053;
		loose = 1;
	};
}
local tbl_12_upvr = {
	SlotsGridLayout = {
		compact = {
			CellPadding = UDim2.new(0, 4, 0, 4);
			CellSize = UDim2.new(0, 40, 0, 40);
		};
		loose = {
			CellPadding = UDim2.new(0, 6, 0, 6);
			CellSize = UDim2.new(0, 58, 0, 58);
		};
	};
	SlotsPadding = {
		compact = {
			PaddingTop = UDim.new(0, 3);
			PaddingBottom = UDim.new(0, 3);
			PaddingLeft = UDim.new(0, 3);
			PaddingRight = UDim.new(0, 3);
		};
		loose = {
			PaddingTop = UDim.new(0, 6);
			PaddingBottom = UDim.new(0, 6);
			PaddingLeft = UDim.new(0, 6);
			PaddingRight = UDim.new(0, 6);
		};
	};
	TagScale = {
		compact = 0.6896551724137931;
		loose = 1;
	};
}
local tbl_10_upvr = {
	common = 1;
	uncommon = 2;
	rare = 4;
	ultra_rare = 10;
	legendary = 26;
}
local tbl_9_upvr = {
	pets = 3;
	transport = 2;
	food = 0.25;
}
local tbl_17_upvr = {
	neon = 4;
	mega_neon = 16;
	flyable = 2;
	rideable = 2;
}
function var27.promise_get_verified_status(arg1, arg2) -- Line 140
	--[[ Upvalues[4]:
		[1]: var5_result1_upvr_2 (readonly)
		[2]: load_upvr_result1_upvr_3 (readonly)
		[3]: var5_result1_upvr_5 (readonly)
		[4]: var5_result1_upvr_11 (readonly)
	]]
	return var5_result1_upvr_2.new(function(arg1_2, arg2_2, arg3) -- Line 141
		--[[ Upvalues[4]:
			[1]: load_upvr_result1_upvr_3 (copied, readonly)
			[2]: arg2 (readonly)
			[3]: var5_result1_upvr_5 (copied, readonly)
			[4]: var5_result1_upvr_11 (copied, readonly)
		]]
		local any_get_server_result1 = load_upvr_result1_upvr_3.get_server(arg2, "player_tags")
		if not any_get_server_result1 then
			any_get_server_result1 = {}
		end
		for i_2, v_2 in any_get_server_result1 do
			if var5_result1_upvr_5.get_icon_from_tag(v_2) then
				arg1_2(v_2)
			end
		end
		i_2 = game
		if arg2 ~= i_2.Players.LocalPlayer and var5_result1_upvr_11.promise_get_is_friends_with(arg2.UserId):expect() then
			arg1_2("friend")
		end
		arg1_2(nil)
	end)
end
local function calculate_offer_score_upvr(arg1) -- Line 157, Named "calculate_offer_score"
	--[[ Upvalues[4]:
		[1]: var5_result1_upvr_10 (readonly)
		[2]: tbl_10_upvr (readonly)
		[3]: tbl_9_upvr (readonly)
		[4]: tbl_17_upvr (readonly)
	]]
	local var65
	for _, v_3 in ipairs(arg1.items) do
		local var69
		for i_4, v_4 in pairs(tbl_17_upvr) do
			if v_3.properties[i_4] then
				var69 += v_4
			end
		end
		if var69 == 0 then
			var69 = 1
		end
		var65 += (tbl_10_upvr[var5_result1_upvr_10[v_3.category][v_3.kind].rarity] or 1) * (tbl_9_upvr[v_3.category] or 1) * var69
	end
	return var65
end
local function _(arg1) -- Line 183, Named "send_chat_message"
	--[[ Upvalues[2]:
		[1]: var25_upvr (readonly)
		[2]: TextChatService_upvr (readonly)
	]]
	local var70
	if var25_upvr then
	else
		var70 = TextChatService_upvr:FindFirstChild("TextChannels")
		if var70 then
			var70 = TextChatService_upvr:FindFirstChild("TextChannels"):FindFirstChild("RBXGeneral")
		end
		if var70 then
			var70:SendAsync(arg1)
		end
	end
end
local function _(arg1) -- Line 194, Named "get_item_name"
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_10 (readonly)
	]]
	local var72 = var5_result1_upvr_10[arg1.category][arg1.kind]
	if var72 then
		return var72.name
	end
	return var72.kind
end
local var73_upvw = false
local function _(arg1) -- Line 200, Named "should_show_friendship_confirmation"
	--[[ Upvalues[1]:
		[1]: var73_upvw (read and write)
	]]
	if var73_upvw or arg1.category ~= "pets" then
		return false
	end
	local friendship_level = arg1.properties.friendship_level
	if 0 >= (friendship_level or 0) then
		friendship_level = false
	else
		friendship_level = true
	end
	return friendship_level
end
function var27._evaluate_trade_fairness(arg1) -- Line 206
	--[[ Upvalues[2]:
		[1]: calculate_offer_score_upvr (readonly)
		[2]: var5_result1_upvr_14 (readonly)
	]]
	local calculate_offer_score_upvr_result1 = calculate_offer_score_upvr(arg1:_get_my_offer())
	local calculate_offer_score_result1 = calculate_offer_score_upvr(arg1:_get_partner_offer())
	if var5_result1_upvr_14.use_test_lab_behavior() then
		arg1:_show_experimental_warning()
	end
	if calculate_offer_score_upvr_result1 < 10 and calculate_offer_score_result1 < 10 then
	else
		if 3 < calculate_offer_score_result1 / calculate_offer_score_upvr_result1 then
			arg1:_show_scam_perpetrator_warning()
			return
		end
		if 3 < calculate_offer_score_upvr_result1 / calculate_offer_score_result1 then
			arg1:_show_scam_victim_warning()
		end
	end
end
function var27._confirm_clear_colored_pets(arg1) -- Line 225
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_10 (readonly)
		[2]: any_GetTranslatorForPlayer_result1_upvr (readonly)
	]]
	-- KONSTANTWARNING: Variable analysis failed. Output will have some incorrect variable assignments
	local tbl_11 = {}
	for _, v_5 in arg1:_get_partner_offer().items do
		if v_5 and v_5.properties then
			local var114
			if v_5.properties.sealed_colors ~= nil then
				local var115 = var5_result1_upvr_10[v_5.category][v_5.kind]
				if var115 then
					var114 = var115.name
				else
					var114 = var115.kind
				end
				table.insert(tbl_11, var114)
			end
		end
	end
	if 0 < #tbl_11 then
		for i_6, v_6 in tbl_11 do
			tbl_11[i_6] = any_GetTranslatorForPlayer_result1_upvr:Translate(workspace, v_6)
		end
		arg1.UIManager.apps.DialogApp:dialog({
			text = "Permanent Hair Spray for the following will be cleared:\n%s":format(table.concat(tbl_11, '\n'));
			button = "I understand";
			yields = false;
		})
	end
end
function var27._show_experimental_warning(arg1) -- Line 248
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_3 (readonly)
	]]
	local var117
	if not var5_result1_upvr_3.data_clearing.on then
		var117 = ""
	elseif var5_result1_upvr_3.data_clearing.seconds <= 3600 then
		var117 = " within the next hour"
	elseif var5_result1_upvr_3.data_clearing.seconds <= 86400 then
		var117 = " within the next day"
	elseif var5_result1_upvr_3.data_clearing.seconds <= 604800 then
		var117 = " within the next week"
	else
		var117 = ""
	end
	arg1.UIManager.apps.DialogApp:dialog({
		text = `This is the Test Lab. Your Test Lab items WILL BE DELETED AUTOMATICALLY{var117}. DO NOT trade Test Lab items for Adopt Me items; it is a bannable offense.`;
		button = "Okay";
		yields = false;
	})
end
function var27._show_scam_victim_warning(arg1) -- Line 269
	arg1.UIManager.apps.DialogApp:dialog({
		text = "This trade seems unbalanced. Be careful - you could be getting scammed.";
		button = "Next";
		yields = false;
	})
	arg1.UIManager.apps.DialogApp:dialog({
		text = "Any items lost to scams WILL NOT be returned. Be sure before you accept!";
		button = "I understand";
		yields = false;
	})
end
function var27._show_scam_perpetrator_warning(arg1) -- Line 282
	arg1.UIManager.apps.DialogApp:dialog({
		text = "This trade seems unbalanced. Remember, scamming and real world trading are BANNABLE!";
		button = "Next";
		yields = false;
	})
end
function var27._set_confirmation_arrow_rotating(arg1, arg2) -- Line 290
	--[[ Upvalues[1]:
		[1]: RunService_upvr (readonly)
	]]
	if arg2 then
		if arg1.confirmation_arrow_rotation_connection then
		else
			arg1.confirmation_arrow_rotation_connection = RunService_upvr.Heartbeat:connect(function(arg1_3) -- Line 295
				--[[ Upvalues[1]:
					[1]: arg1 (readonly)
				]]
				arg1.confirmation_frame.TradeIcon.Rotation = arg1.confirmation_frame.TradeIcon.Rotation + 220 * arg1_3
			end)
		end
	end
	arg1.confirmation_frame.TradeIcon.Rotation = 0
	if arg1.confirmation_arrow_rotation_connection then
		arg1.confirmation_arrow_rotation_connection:Disconnect()
		arg1.confirmation_arrow_rotation_connection = nil
	end
end
function var27._on_confirm_pressed(arg1) -- Line 307
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_8 (readonly)
	]]
	var5_result1_upvr_8.get("TradeAPI/ConfirmTrade"):FireServer()
	local _, any__get_my_offer_result2_4 = arg1:_get_my_offer()
	arg1:_change_local_trade_state({
		[any__get_my_offer_result2_4] = {
			confirmed = true;
		};
	})
	arg1:refresh_all()
end
function var27._get_trade_total_item_count(arg1) -- Line 331
	local any__get_local_trade_state_result1_3 = arg1:_get_local_trade_state()
	return #any__get_local_trade_state_result1_3.sender_offer.items + #any__get_local_trade_state_result1_3.recipient_offer.items
end
local negotiation_lock_time_upvr = var5_result1_upvr_4.negotiation_lock_time
local confirmation_lock_time_per_item_upvr = var5_result1_upvr_4.confirmation_lock_time_per_item
function var27._get_lock_time(arg1) -- Line 337
	--[[ Upvalues[2]:
		[1]: negotiation_lock_time_upvr (readonly)
		[2]: confirmation_lock_time_per_item_upvr (readonly)
	]]
	if arg1:_get_current_trade_stage() == "negotiation" then
		return negotiation_lock_time_upvr
	end
	return math.clamp(confirmation_lock_time_per_item_upvr * arg1:_get_trade_total_item_count(), 5, 15)
end
function var27._lock_trade_for_appropriate_time(arg1) -- Line 346
	arg1.lock_countdown:stop()
	arg1.lock_countdown:set_duration(arg1:_get_lock_time())
	arg1.lock_countdown:start()
end
function var27._on_unaccept_pressed(arg1) -- Line 352
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_8 (readonly)
	]]
	var5_result1_upvr_8.get("TradeAPI/UnacceptNegotiation"):FireServer()
	if not arg1:_get_local_trade_state() then
	else
		local _, any__get_my_offer_result2 = arg1:_get_my_offer()
		arg1:_change_local_trade_state({
			[any__get_my_offer_result2] = {
				negotiated = false;
			};
		})
		arg1:refresh_all()
	end
end
function var27._on_accept_pressed(arg1) -- Line 369
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_8 (readonly)
	]]
	var5_result1_upvr_8.get("TradeAPI/AcceptNegotiation"):FireServer()
	if not arg1:_get_local_trade_state() then
	else
		local _, any__get_my_offer_result2_5 = arg1:_get_my_offer()
		arg1:_change_local_trade_state({
			[any__get_my_offer_result2_5] = {
				negotiated = true;
			};
		})
		arg1:refresh_all()
	end
end
function var27._get_my_offer(arg1) -- Line 400
	local any__get_local_trade_state_result1_4 = arg1:_get_local_trade_state()
	local spectating_3 = arg1.spectating
	if not spectating_3 then
		if game.Players.LocalPlayer ~= any__get_local_trade_state_result1_4.sender then
			spectating_3 = false
		else
			spectating_3 = true
		end
	end
	if spectating_3 then
		return any__get_local_trade_state_result1_4.sender_offer, "sender_offer"
	end
	return any__get_local_trade_state_result1_4.recipient_offer, "recipient_offer"
end
function var27._get_partner_offer(arg1) -- Line 411
	local any__get_local_trade_state_result1_5 = arg1:_get_local_trade_state()
	local spectating = arg1.spectating
	if not spectating then
		if game.Players.LocalPlayer ~= any__get_local_trade_state_result1_5.sender then
			spectating = false
		else
			spectating = true
		end
	end
	if spectating then
		return any__get_local_trade_state_result1_5.recipient_offer, "recipient_offer"
	end
	return any__get_local_trade_state_result1_5.sender_offer, "sender_offer"
end
function var27._get_current_trade_stage(arg1) -- Line 422
	local any__get_local_trade_state_result1_2 = arg1:_get_local_trade_state()
	local var143
	local function INLINED() -- Internal function, doesn't exist in bytecode
		var143 = any__get_local_trade_state_result1_2.current_stage
		return var143
	end
	if not any__get_local_trade_state_result1_2 or not INLINED() then
		var143 = nil
	end
	return var143
end
local function recursive_merge_upvr(arg1, arg2) -- Line 433, Named "recursive_merge"
	--[[ Upvalues[1]:
		[1]: recursive_merge_upvr (readonly)
	]]
	for i_7, v_7 in pairs(arg2) do
		if type(v_7) == "table" and arg1[i_7] and type(arg1[i_7]) == "table" then
			recursive_merge_upvr(arg1[i_7], arg2[i_7])
		else
			arg1[i_7] = v_7
		end
	end
	return arg1
end
function var27._change_local_trade_state(arg1, arg2) -- Line 444
	--[[ Upvalues[1]:
		[1]: recursive_merge_upvr (readonly)
	]]
	arg1:_overwrite_local_trade_state(recursive_merge_upvr(arg1:_get_local_trade_state(), arg2))
end
function var27._overwrite_local_trade_state(arg1, arg2) -- Line 449
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_6 (readonly)
	]]
	arg1.local_trade_state = var5_result1_upvr_6.deep_copy(arg2)
	arg1:_on_local_trade_state_changed(arg1:_get_local_trade_state(), arg2)
end
function var27._get_local_trade_state(arg1) -- Line 457
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_6 (readonly)
	]]
	return var5_result1_upvr_6.deep_copy(arg1.local_trade_state)
end
function var27._get_my_player(arg1) -- Line 461
	local any__get_local_trade_state_result1_6 = arg1:_get_local_trade_state()
	local spectating_2 = arg1.spectating
	if not spectating_2 then
		if game.Players.LocalPlayer ~= any__get_local_trade_state_result1_6.sender then
			spectating_2 = false
		else
			spectating_2 = true
		end
	end
	if spectating_2 then
		return any__get_local_trade_state_result1_6.sender
	end
	return any__get_local_trade_state_result1_6.recipient
end
function var27._get_partner(arg1) -- Line 472
	local any__get_local_trade_state_result1 = arg1:_get_local_trade_state()
	local spectating_4 = arg1.spectating
	if not spectating_4 then
		if game.Players.LocalPlayer ~= any__get_local_trade_state_result1.sender then
			spectating_4 = false
		else
			spectating_4 = true
		end
	end
	if spectating_4 then
		return any__get_local_trade_state_result1.recipient
	end
	return any__get_local_trade_state_result1.sender
end
function var27._show_intro_message(arg1) -- Line 483
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_21 (readonly)
	]]
	-- KONSTANTERROR: [0] 1. Error Block 23 start (CF ANALYSIS FAILED)
	local any_get_setting_client_result1_2 = var5_result1_upvr_21.get_setting_client({
		setting_id = "trade_chat";
	})
	if any_get_setting_client_result1_2 == "All" or any_get_setting_client_result1_2 == "Partner Only" then
		-- KONSTANTWARNING: GOTO [49] #37
	end
	-- KONSTANTERROR: [0] 1. Error Block 23 end (CF ANALYSIS FAILED)
	-- KONSTANTERROR: [27] 20. Error Block 22 start (CF ANALYSIS FAILED)
	if any_get_setting_client_result1_2 == "None" then
		-- KONSTANTWARNING: GOTO [49] #37
	end
	-- KONSTANTERROR: [27] 20. Error Block 22 end (CF ANALYSIS FAILED)
end
function var27._update_spectator_count(arg1, arg2) -- Line 516
	if not arg2 or not arg2.subscriber_count then
		local var155 = 0
	end
	local Count = arg1.spectate_frame.SpectatorInfo.Count
	Count.Text = var155
	if var155 < 10 then
	else
	end
	Count.Size = UDim2.fromOffset(36, Count.Size.Y.Offset)
end
function var27._update_busy_indicators(arg1, arg2) -- Line 523
	if not arg2 or not arg2.busy_indicators then
		local tbl_13 = {}
	end
	if arg2 then
	end
	arg1.partner_negotiation_offer_pane:display_busy(tbl_13[tostring(arg1:_get_partner().UserId)])
	if arg1.spectating then
		local var158 = arg2
		if var158 then
			var158 = arg1:_get_my_player().UserId
		end
		arg1.my_negotiation_offer_pane:display_busy(tbl_13[tostring(var158)])
	end
end
function var27._on_local_trade_state_changed(arg1, arg2, arg3) -- Line 534
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_10 (readonly)
	]]
	if arg2 == nil or arg3 == nil or arg3.trade_id ~= arg2.trade_id then
		arg1:_toggle_chat_visibility(false)
		arg1:_clear_chat()
		arg1:_hide_speech_bubble()
		if arg3 then
			if arg3.sender ~= game.Players.LocalPlayer then
				if arg3.recipient == game.Players.LocalPlayer then
				else
				end
			end
		end
		arg1:_toggle_spectate(true)
		if arg3 then
			for _, v_8 in arg1.offer_panes do
				v_8:reset_shown_items()
			end
			if not arg1.spectating then
				arg1:_show_intro_message()
			end
			arg1.quick_chat_emojis:reset_cooldowns()
		end
	end
	arg1:_update_busy_indicators(arg3)
	arg1:_update_spectator_count(arg3)
	local var211
	local function INLINED_4() -- Internal function, doesn't exist in bytecode
		var211 = arg1:_get_my_offer()
		return next(var211.items)
	end
	if arg3 and not arg2 and (INLINED_4() or next(arg1:_get_partner_offer().items)) then
		arg1:_lock_trade_for_appropriate_time()
	end
	local function INLINED_5() -- Internal function, doesn't exist in bytecode
		var211 = arg3.trade_id
		return var211 ~= arg2.trade_id
	end
	if arg2 == nil or arg3 == nil or INLINED_5() then
	else
		var211 = false
		if arg2.current_stage == "negotiation" then
			if arg3.current_stage ~= "negotiation" then
				var211 = false
			else
				var211 = true
			end
		end
		if var211 then
			local _, any__get_partner_offer_result2_2 = arg1:_get_partner_offer()
			for _, v_13 in arg2[any__get_partner_offer_result2_2].items do
				({})[v_13.unique] = v_13
			end
			for _, v_14 in arg3[any__get_partner_offer_result2_2].items do
				({})[v_14.unique] = v_14
				local var215
			end
			for i_16, v_15 in {} do
				local var216
				if not var215[i_16] then
					local var217 = var5_result1_upvr_10[v_15.category][v_15.kind]
					if var217 then
						var216 = var217.name
					else
						var216 = var217.kind
					end
					arg1:_render_message_in_trade_chat(nil, `{arg1:_get_partner().Name} removed {var216}.`, true)
				end
				-- KONSTANTERROR: Expression was reused, decompilation is incorrect
			end
			for i_17, v_16 in var215 do
				-- KONSTANTERROR: Expression was reused, decompilation is incorrect
				if not ({})[i_17] then
					-- KONSTANTERROR: Expression was reused, decompilation is incorrect
					local var218 = var5_result1_upvr_10[v_16.category][v_16.kind]
					if var218 then
						var216 = var218.name
					else
						var216 = var218.kind
					end
					arg1:_render_message_in_trade_chat(nil, `{arg1:_get_partner().Name} added {var216}.`, true)
				end
			end
		end
		local var219 = true
		if arg2.offer_version == arg3.offer_version then
			var219 = false
			if arg2.current_stage == "negotiation" then
				if arg3.current_stage ~= "confirmation" then
					var219 = false
				else
					var219 = true
				end
			end
		end
		if var219 then
			arg1:_lock_trade_for_appropriate_time()
		end
		if not arg1.spectating and arg2.current_stage == "negotiation" and arg3.current_stage == "confirmation" then
			arg1:_evaluate_trade_fairness()
			arg1:_confirm_clear_colored_pets()
		end
	end
end
function var27._remove_item_from_my_offer(arg1, arg2) -- Line 617
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_8 (readonly)
	]]
	if arg2.category == "houses" then
		arg1.UIManager.apps.HintApp:hint({
			text = "You can't remove this item.";
			length = 5;
			overridable = true;
		})
	else
		var5_result1_upvr_8.get("TradeAPI/RemoveItemFromOffer"):FireServer(arg2.unique)
		local any__get_my_offer_result1_3, any__get_my_offer_result2_3 = arg1:_get_my_offer()
		table.remove(any__get_my_offer_result1_3.items, table.find(any__get_my_offer_result1_3.items, arg2))
		arg1:_change_local_trade_state({
			[any__get_my_offer_result2_3] = {
				items = any__get_my_offer_result1_3.items;
			};
		})
		arg1:_lock_trade_for_appropriate_time()
		arg1:refresh_all()
	end
end
function var27._local_player_meets_license_requirement_for_item(arg1, arg2) -- Line 646
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_19 (readonly)
	]]
	if var5_result1_upvr_19.entry_requires_trade_license(arg2) then
		local any__get_local_trade_state_result1_9 = arg1:_get_local_trade_state()
		local _, any__get_my_offer_result2_2 = arg1:_get_my_offer()
		if any__get_my_offer_result2_2 == "sender_offer" then
			return any__get_local_trade_state_result1_9.sender_has_trade_license
		end
		return any__get_local_trade_state_result1_9.recipient_has_trade_license
	end
	return true
end
local tbl_31_upvr = {
	success = 1;
	retry = 2;
	fail = 3;
}
local var5_result1_upvr_9 = load_upvr("BackpackLockTracker")
function var27._add_item_to_my_offer(arg1) -- Line 666
	--[[ Upvalues[9]:
		[1]: var5_result1_upvr_8 (readonly)
		[2]: load_upvr_result1_upvr_3 (readonly)
		[3]: tbl_31_upvr (readonly)
		[4]: var5_result1_upvr_10 (readonly)
		[5]: load_upvr (readonly)
		[6]: var5_result1_upvr_9 (readonly)
		[7]: var5_result1_upvr_19 (readonly)
		[8]: var73_upvw (read and write)
		[9]: var5_result1_upvr_6 (readonly)
	]]
	-- KONSTANTERROR: [0] 1. Error Block 31 start (CF ANALYSIS FAILED)
	local BackpackApp_upvr = arg1.UIManager.apps.BackpackApp
	if BackpackApp_upvr:is_picking_item() then return end
	var5_result1_upvr_8.get("TradeAPI/ToggleBusyIndication"):FireServer({
		picking = true;
	})
	local attempt_pick_item_data_result1, _, _ = (function() -- Line 672, Named "attempt_pick_item_data"
		--[[ Upvalues[7]:
			[1]: BackpackApp_upvr (readonly)
			[2]: load_upvr_result1_upvr_3 (copied, readonly)
			[3]: arg1 (readonly)
			[4]: tbl_31_upvr (copied, readonly)
			[5]: var5_result1_upvr_10 (copied, readonly)
			[6]: load_upvr (copied, readonly)
			[7]: var5_result1_upvr_9 (copied, readonly)
		]]
		local any_pick_item_result1_2 = BackpackApp_upvr:pick_item({
			keep_cached_scroll_positions_on_open = true;
			allow_callback = function(arg1_5) -- Line 675, Named "allow_callback"
				return true
			end;
		})
		if any_pick_item_result1_2 and any_pick_item_result1_2.category == "stickers" then
			local any_get_result1 = load_upvr_result1_upvr_3.get("player_profile")
			if not any_get_result1 then
				any_get_result1 = {}
			end
			local pages = any_get_result1.pages
			if not pages then
				pages = {}
			end
			for i_9, v_9 in pages do
				local stickers_2 = v_9.stickers
				if not stickers_2 then
					stickers_2 = {}
				end
				for _, v_10 in stickers_2 do
					if v_10.unique == any_pick_item_result1_2.unique then
						if arg1.UIManager.apps.DialogApp:dialog({
							text = "This sticker is currently in use. Continue?";
							left = "No";
							right = "Yes";
						}) ~= "Yes" then
							return tbl_31_upvr.retry
						end
					end
				end
			end
		end
		if any_pick_item_result1_2 and not BackpackApp_upvr:check_if_item_hidden(any_pick_item_result1_2) then
			local var262 = var5_result1_upvr_10[any_pick_item_result1_2.category][any_pick_item_result1_2.kind]
			local any_is_item_tradeable_result1 = load_upvr("ItemHider").is_item_tradeable(var262, any_pick_item_result1_2)
			if any_is_item_tradeable_result1 then
				any_is_item_tradeable_result1 = not var5_result1_upvr_9.is_locked(any_pick_item_result1_2)
			end
			if not any_is_item_tradeable_result1 then
				v_9 = arg1
				i_9 = v_9.UIManager
				i_9 = {}
				v_9 = "You can't trade that item!"
				i_9.text = v_9
				v_9 = "Okay"
				i_9.button = v_9
				v_9 = false
				i_9.yield = v_9
				i_9.apps.DialogApp:dialog(i_9)
				return tbl_31_upvr.retry
			end
			i_9 = var262
			return tbl_31_upvr.success, any_pick_item_result1_2, i_9
		end
		return tbl_31_upvr.fail
	end)()
	if attempt_pick_item_data_result1 == tbl_31_upvr.retry then
		-- KONSTANTWARNING: GOTO [33] #27
	end
	-- KONSTANTERROR: [0] 1. Error Block 31 end (CF ANALYSIS FAILED)
	-- KONSTANTERROR: [41] 33. Error Block 46 start (CF ANALYSIS FAILED)
	-- KONSTANTWARNING: Failed to evaluate expression, replaced with nil [49.1787]
	if attempt_pick_item_data_result1 == tbl_31_upvr.retry then
		-- KONSTANTWARNING: GOTO [50] #40
	end
	-- KONSTANTERROR: [41] 33. Error Block 46 end (CF ANALYSIS FAILED)
end
function var27._decline_trade(arg1, arg2) -- Line 774
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_8 (readonly)
	]]
	if not arg2 then
		var5_result1_upvr_8.get("TradeAPI/DeclineTrade"):FireServer()
	end
	arg1.lock_countdown:stop()
	arg1:_overwrite_local_trade_state(nil)
	arg1.UIManager.set_app_visibility(arg1.ClassName, false)
end
function var27.prompt_safety_hub_navigation(arg1) -- Line 786
	arg1.should_prompt_safety_hub_navigation = false
	if arg1.UIManager.apps.DialogApp:dialog({
		left = "Cancel";
		right = "Go!";
		text = "Travel to the Safety Hub to get your Trading License?";
	}) == "Go!" then
		arg1.UIManager.apps.GuideArrowApp:navigate("TradeLicenseZone", nil, nil, false)
	end
end
local var5_result1_upvr_12 = load_upvr("PolicyHelper")
function var27.check_and_warn_if_trading_restricted(arg1) -- Line 800
	--[[ Upvalues[3]:
		[1]: var5_result1_upvr_12 (readonly)
		[2]: var5_result1_upvr_14 (readonly)
		[3]: var5_result1_upvr_3 (readonly)
	]]
	local any_is_trading_prohibited_result1, any_is_trading_prohibited_result2 = var5_result1_upvr_12.is_trading_prohibited(game.Players.LocalPlayer)
	if any_is_trading_prohibited_result1 then
		arg1.UIManager.apps.DialogApp:dialog({
			text = any_is_trading_prohibited_result2;
			button = "Okay";
		})
	end
	local var272
	if var5_result1_upvr_14.use_test_lab_behavior() and not var5_result1_upvr_3.allow_trading then
		var272 = true
		arg1.UIManager.apps.DialogApp:dialog({
			text = "Trading has been turned off for this Test Lab session.";
			button = "Okay";
		})
	end
	return var272
end
local var274_upvw = true
function var27.show_scam_warning(arg1) -- Line 820
	--[[ Upvalues[1]:
		[1]: var274_upvw (read and write)
	]]
	if var274_upvw then
		var274_upvw = false
		arg1.UIManager.apps.DialogApp:dialog({
			text = "Be careful when trading - never trade items for Bucks or Robux! Only use the Trade menu to trade items, or you may get scammed. Stay safe!";
			button = "Okay";
		})
	end
end
function var27.show(arg1) -- Line 830
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_14 (readonly)
	]]
	arg1.UIManager.set_app_visibility("PlayerProfileApp", false)
	arg1.instance.Frame.Visible = true
	arg1:refresh_all()
	arg1:_listen_for_typing(true)
	if not arg1.spectating and var5_result1_upvr_14.use_test_lab_behavior() then
		arg1:_show_experimental_warning()
	end
end
function var27.hide(arg1) -- Line 842
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_2 (readonly)
	]]
	arg1.instance.Frame.Visible = false
	arg1:_listen_for_typing(false)
	arg1:_cancel_infinite_confirmation_detection()
	arg1:_set_confirmation_arrow_rotating(false)
	arg1.UIManager.apps.BackpackApp:reset_hidden_item_tag(arg1.ClassName)
	if arg1.should_prompt_safety_hub_navigation == true then
		var5_result1_upvr_2.try(function() -- Line 852
			--[[ Upvalues[1]:
				[1]: arg1 (readonly)
			]]
			arg1:prompt_safety_hub_navigation()
		end)
	end
	arg1.my_negotiation_offer_pane:set_items({})
	arg1.my_confirmation_offer_pane:set_items({})
	arg1.partner_negotiation_offer_pane:set_items({})
	arg1.partner_confirmation_offer_pane:set_items({})
	arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox:ReleaseFocus()
	arg1:_decline_trade()
	arg1:_show_friendship_border(false)
end
function var27._move_xbox_selection_between_negotiation_and_confirmation(arg1) -- Line 869
	--[[ Upvalues[1]:
		[1]: GuiService_upvr (readonly)
	]]
	if not GuiService_upvr.SelectedObject then
	else
		if arg1.negotiation_frame.Visible == false and GuiService_upvr.SelectedObject:IsDescendantOf(arg1.negotiation_frame) then
			arg1.watch:select_object(arg1.confirmation_frame.Accept)
			return
		end
		if arg1.confirmation_frame.Visible == false and GuiService_upvr.SelectedObject:IsDescendantOf(arg1.confirmation_frame) then
			arg1.watch:select_object(arg1.negotiation_body.Accept)
		end
	end
end
function var27._is_trade_empty(arg1) -- Line 879
	local len = #arg1:_get_partner_offer().items
	if 0 + #arg1:_get_my_offer().items + len ~= 0 then
		len = false
	else
		len = true
	end
	return len
end
function var27._refresh_lock_related_ui(arg1) -- Line 890
	if arg1.lock_countdown:is_going() then
		local ceiled = math.ceil(arg1.lock_countdown:get_remaining_time())
		arg1.negotiation_accept_button_label.Text = "Accept (%d)":format(ceiled)
		arg1.negotiation_accept_button:set_state("unpressable")
		arg1.confirmation_accept_button:set_state("unpressable")
		arg1.confirmation_frame.TradeIcon.Countdown.Visible = true
		arg1.confirmation_frame.LockIcon.Visible = not arg1.spectating
		arg1.negotiation_frame.Body.LockIcon.Visible = not arg1.spectating
		arg1.confirmation_frame.TradeIcon.Countdown.Text = tostring(ceiled)
		arg1.confirmation_frame.TradeIcon.ImageTransparency = 0.7
	else
		if not arg1:_get_local_trade_state() then return end
		local any__get_my_offer_result1_2 = arg1:_get_my_offer()
		if not any__get_my_offer_result1_2.negotiated then
			if arg1:_is_trade_empty() then
				arg1.negotiation_accept_button_label.Text = "Accept"
				arg1.negotiation_accept_button:set_state("unpressable")
			else
				arg1.negotiation_accept_button_label.Text = "Accept"
				arg1.negotiation_accept_button:set_state("normal")
			end
		end
		if any__get_my_offer_result1_2.confirmed then
			arg1.confirmation_accept_button:set_state("unpressable")
		else
			arg1.confirmation_accept_button:set_state("normal")
		end
		arg1.confirmation_frame.TradeIcon.Countdown.Visible = false
		arg1.confirmation_frame.LockIcon.Visible = false
		arg1.negotiation_frame.Body.LockIcon.Visible = false
		arg1.confirmation_frame.TradeIcon.ImageTransparency = 0
	end
end
function var27._start_infinite_confirmation_detection(arg1) -- Line 935
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_2 (readonly)
		[2]: var5_result1_upvr_8 (readonly)
	]]
	if not arg1._debug_infinite_confirmation_promise then
		local any_andThen_result1_upvr = var5_result1_upvr_2.delay(30):andThen(function() -- Line 937
			--[[ Upvalues[1]:
				[1]: var5_result1_upvr_8 (copied, readonly)
			]]
			var5_result1_upvr_8.get("ErrorReportAPI/TradeDebugStashInfiniteConfirmation"):FireServer()
		end)
		arg1._debug_infinite_confirmation_promise = any_andThen_result1_upvr
		any_andThen_result1_upvr:finally(function() -- Line 943
			--[[ Upvalues[2]:
				[1]: arg1 (readonly)
				[2]: any_andThen_result1_upvr (readonly)
			]]
			if arg1._debug_infinite_confirmation_promise == any_andThen_result1_upvr then
				arg1._debug_infinite_confirmation_promise = nil
			end
		end)
	end
end
function var27._cancel_infinite_confirmation_detection(arg1) -- Line 951
	if arg1._debug_infinite_confirmation_promise then
		arg1._debug_infinite_confirmation_promise:cancel()
	end
end
function var27._show_friendship_border(arg1, arg2) -- Line 957
	--[[ Upvalues[1]:
		[1]: var5_result1_upvr_16 (readonly)
	]]
	arg1.instance.Frame.NegotiationFrame.FriendHighlight.Visible = arg2
	arg1.instance.Frame.NegotiationFrame.FriendBorder.Visible = arg2
	local PartnerFrame = arg1.instance.Frame.NegotiationFrame.Header.PartnerFrame
	PartnerFrame.NameLabel.FriendLabel.Visible = arg2
	local var284 = var5_result1_upvr_16
	if arg2 then
		var284 = "background"
	else
		var284 = "saturated"
	end
	local any_lookup_result1 = var284.lookup(var284)
	PartnerFrame.ProfileIcon.ImageColor3 = any_lookup_result1
	PartnerFrame.NameLabel.TextColor3 = any_lookup_result1
end
function var27.refresh_all(arg1) -- Line 969
	--[[ Upvalues[5]:
		[1]: var5_result1_upvr_18 (readonly)
		[2]: GuiService_upvr (readonly)
		[3]: var5_result1_upvr_17 (readonly)
		[4]: var5_result1_upvr_5 (readonly)
		[5]: var5_result1_upvr_11 (readonly)
	]]
	local var312
	if not arg1:_get_local_trade_state() then
		arg1:_cancel_infinite_confirmation_detection()
	else
		local SelectedObject = GuiService_upvr.SelectedObject
		local any__get_my_offer_result1_4 = arg1:_get_my_offer()
		local any__get_partner_offer_result1_2 = arg1:_get_partner_offer()
		local any__get_current_trade_stage_result1_3_upvr = arg1:_get_current_trade_stage()
		if any__get_current_trade_stage_result1_3_upvr == "negotiation" then
			var312 = arg1.negotiation_my_profile_icon
			var312.Visible = arg1.spectating
			var312 = arg1.negotiation_partner_profile_icon
			var312.Visible = true
			var312 = arg1.my_profile_button.instance
			var312.Visible = arg1.spectating
			var312 = arg1.instance.Frame.NegotiationFrame
			var312.Visible = true
			var312 = arg1.instance.Frame.ConfirmationFrame
			var312.Visible = false
			var312 = arg1.spectate_frame
			var312.Parent = arg1.negotiation_frame
			var312 = arg1.my_negotiation_offer_pane:set_items
			var312(any__get_my_offer_result1_4.items)
			var312 = arg1.partner_negotiation_offer_pane:set_items
			var312(any__get_partner_offer_result1_2.items)
			var312 = any__get_my_offer_result1_4.negotiated
			if var312 then
				var312 = arg1.my_negotiation_offer_pane:set_accepted
				var312(true)
				var312 = arg1.negotiation_accept_button:set_state
				var312("selected")
				var312 = arg1.negotiation_accept_button_label
				var312.Text = "Unaccept"
			else
				var312 = arg1.my_negotiation_offer_pane:set_accepted
				var312(false)
				var312 = arg1.negotiation_accept_button:set_state
				var312("normal")
				var312 = arg1.negotiation_accept_button_label
				var312.Text = "Accept"
			end
			var312 = any__get_partner_offer_result1_2.negotiated
			if var312 then
				var312 = arg1.partner_negotiation_offer_pane:set_accepted
				var312(true)
			else
				var312 = arg1.partner_negotiation_offer_pane:set_accepted
				var312(false)
			end
		elseif any__get_current_trade_stage_result1_3_upvr == "confirmation" then
			var312 = arg1.instance.Frame.NegotiationFrame
			var312.Visible = false
			var312 = arg1.instance.Frame.ConfirmationFrame
			var312.Visible = true
			var312 = arg1.spectate_frame
			var312.Parent = arg1.confirmation_frame
			var312 = arg1.my_confirmation_offer_pane:set_items
			var312(any__get_my_offer_result1_4.items)
			var312 = arg1.partner_confirmation_offer_pane:set_items
			var312(any__get_partner_offer_result1_2.items)
			var312 = any__get_my_offer_result1_4.confirmed
			if var312 then
				var312 = arg1.my_confirmation_offer_pane:set_accepted
				var312(true)
				var312 = arg1.confirmation_accept_button:set_state
				var312("unpressable")
				var312 = arg1.confirmation_accept_button.instance.Face.TextLabel
				var312.Text = "Confirmed!"
			else
				var312 = arg1.my_confirmation_offer_pane:set_accepted
				var312(false)
				var312 = arg1.confirmation_accept_button.instance.Face.TextLabel
				var312.Text = "Confirm"
				var312 = arg1.confirmation_accept_button:set_state
				var312("normal")
			end
			var312 = any__get_partner_offer_result1_2.confirmed
			if var312 then
				var312 = arg1.partner_confirmation_offer_pane:set_accepted
				var312(true)
			else
				var312 = arg1.partner_confirmation_offer_pane:set_accepted
				var312(false)
			end
		end
		var312 = any__get_my_offer_result1_4.confirmed
		if var312 then
			var312 = any__get_partner_offer_result1_2.confirmed
			if var312 then
				var312 = arg1:_set_confirmation_arrow_rotating
				var312(true)
				var312 = arg1.confirmation_decline_button:set_state
				var312("unpressable")
				var312 = arg1:_start_infinite_confirmation_detection
				var312()
				-- KONSTANTWARNING: GOTO [277] #174
			end
		end
		var312 = arg1.confirmation_decline_button:set_state
		var312("cancel")
		var312 = arg1:_set_confirmation_arrow_rotating
		var312(false)
		var312 = arg1:_cancel_infinite_confirmation_detection
		var312()
		var312 = arg1:_refresh_lock_related_ui
		var312()
		var312 = arg1.update_partner_icons_promise:cancel
		var312()
		var312 = arg1.update_my_icons_promise:cancel
		var312()
		var312 = nil
		local any_get_platform_result1_2 = var5_result1_upvr_17.get_platform()
		if any_get_platform_result1_2 == var5_result1_upvr_17.platform.phone then
			if arg1.spectating then
				any_get_platform_result1_2 = 125
			else
				any_get_platform_result1_2 = 140
			end
			var312 = any_get_platform_result1_2
		else
			if arg1.spectating then
				any_get_platform_result1_2 = 195
			else
				any_get_platform_result1_2 = 220
			end
			var312 = any_get_platform_result1_2
		end
		if any__get_partner_offer_result1_2 then
			any_get_platform_result1_2 = any__get_partner_offer_result1_2.player_name
			arg1.negotiation_partner_name_label.Text = any_get_platform_result1_2:lower()
			arg1.confirmation_partner_name_label.Text = any_get_platform_result1_2:lower()
			arg1.negotiation_partner_name_label.Size = UDim2.new(0, var312, 1, 0)
			arg1.negotiation_partner_name_label.Size = UDim2.new(0, math.min(var312, arg1.negotiation_partner_name_label.TextBounds.X), 1, 0)
			arg1.confirmation_partner_icon.Image = ""
			arg1.negotiation_partner_icon.Image = ""
			arg1.update_partner_icons_promise = arg1:promise_get_verified_status(arg1:_get_partner()):andThen(function(arg1_9) -- Line 1074
				--[[ Upvalues[4]:
					[1]: var5_result1_upvr_5 (copied, readonly)
					[2]: arg1 (readonly)
					[3]: var5_result1_upvr_11 (copied, readonly)
					[4]: any__get_current_trade_stage_result1_3_upvr (readonly)
				]]
				if not arg1_9 or not var5_result1_upvr_5.get_icon_from_tag(arg1_9) then
					local var319 = ""
				end
				arg1.confirmation_partner_icon.Image = var319
				arg1.negotiation_partner_icon.Image = var319
				return var5_result1_upvr_11.promise_get_is_friends_with(arg1:_get_partner().UserId):andThen(function(arg1_10) -- Line 1079
					--[[ Upvalues[2]:
						[1]: arg1 (copied, readonly)
						[2]: any__get_current_trade_stage_result1_3_upvr (copied, readonly)
					]]
					local var321 = arg1_10
					if var321 then
						var321 = false
						if any__get_current_trade_stage_result1_3_upvr == "negotiation" then
							var321 = not arg1.spectating
						end
					end
					arg1:_show_friendship_border(var321)
				end)
			end)
		end
		local player_name = any__get_my_offer_result1_4.player_name
		arg1.confirmation_my_name_label.Text = player_name:lower()
		arg1.negotiation_my_name_label.Text = player_name:lower()
		arg1.negotiation_my_name_label.Size = UDim2.new(0, var312, 1, 0)
		arg1.negotiation_my_name_label.Size = UDim2.new(0, math.min(var312, arg1.negotiation_my_name_label.TextBounds.X), 1, 0)
		arg1.confirmation_my_icon.Image = ""
		arg1.negotiation_my_icon.Image = ""
		arg1.update_my_icons_promise = arg1:promise_get_verified_status(arg1:_get_my_player()):andThen(function(arg1_11) -- Line 1094
			--[[ Upvalues[2]:
				[1]: var5_result1_upvr_5 (copied, readonly)
				[2]: arg1 (readonly)
			]]
			if not arg1_11 or not var5_result1_upvr_5.get_icon_from_tag(arg1_11) then
				local var324 = ""
			end
			arg1.confirmation_my_icon.Image = var324
			arg1.negotiation_my_icon.Image = var324
		end)
		arg1.UIManager.apps.BackpackApp:reset_hidden_item_tag(arg1.ClassName)
		for i_18, v_17 in ipairs(any__get_my_offer_result1_4.items) do
			arg1.UIManager.apps.BackpackApp:set_item_unique_hidden(v_17.unique, arg1.ClassName)
		end
		var5_result1_upvr_18.attempt_preserve_selection_on_recreation()()
		if SelectedObject then
			if SelectedObject.Name == "AddItem" then
				local any_get_add_item_button_if_exists_result1_2 = arg1.my_negotiation_offer_pane:get_add_item_button_if_exists()
				if any_get_add_item_button_if_exists_result1_2 then
					i_18 = any_get_add_item_button_if_exists_result1_2
					arg1.watch:select_object(i_18)
				end
			end
		end
		arg1:_move_xbox_selection_between_negotiation_and_confirmation()
	end
end
function var27.get_negotiation_frame(arg1) -- Line 1120
	return arg1.negotiation_frame
end
function var27.get_chat_message_template(arg1) -- Line 1124
	return arg1.chat_message_template
end
function var27._send_chat_message_from_trade_chat(arg1) -- Line 1128
	--[[ Upvalues[2]:
		[1]: var25_upvr (readonly)
		[2]: TextChatService_upvr (readonly)
	]]
	local TextBox = arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox
	if TextBox.Text == "" then
	else
		local var330
		if var25_upvr then
		else
			var330 = TextChatService_upvr:FindFirstChild("TextChannels")
			if var330 then
				var330 = TextChatService_upvr:FindFirstChild("TextChannels"):FindFirstChild("RBXGeneral")
			end
			if var330 then
				var330:SendAsync(TextBox.Text)
			end
		end
		TextBox.Text = ""
	end
end
function var27._set_unread_messages_count(arg1, arg2) -- Line 1139
	-- KONSTANTERROR: [0] 1. Error Block 20 start (CF ANALYSIS FAILED)
	local var332
	if typeof(arg2) ~= "number" then
		var332 = false
	else
		var332 = true
	end
	assert(var332, "Count must be a number")
	if 99 < arg2 then
		var332 = arg1.negotiation_body.ChatToggle.UnreadCounter
		var332 = "99+"
		var332.TextLabel.Text = var332
		-- KONSTANTWARNING: GOTO [40] #26
	end
	-- KONSTANTERROR: [0] 1. Error Block 20 end (CF ANALYSIS FAILED)
	-- KONSTANTERROR: [30] 21. Error Block 15 start (CF ANALYSIS FAILED)
	var332 = arg1.negotiation_body.ChatToggle.UnreadCounter
	var332.TextLabel.Text = arg2
	var332 = arg1.negotiation_body.ChatToggle
	if 0 >= arg2 then
		var332 = false
	else
		var332 = true
	end
	var332.UnreadCounter.Visible = var332
	arg1.unread_chat_count = arg2
	-- KONSTANTERROR: [30] 21. Error Block 15 end (CF ANALYSIS FAILED)
end
function var27._toggle_chat_visibility(arg1, arg2) -- Line 1153
	if arg2 == nil then
		local var333 = not arg1.negotiation_chat.Visible
	end
	if arg1.instance.Frame.Visible then
		if var333 then
			arg1.watch:select_object(arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox)
		else
			arg1.watch:select_object(arg1.negotiation_body.ChatToggle)
		end
	end
	arg1.negotiation_chat.InputFrame.QuickChatGroup.ChatFrame.Visible = false
	arg1.negotiation_chat.Visible = var333
	if var333 then
		arg1:_set_unread_messages_count(0)
		arg1:_hide_speech_bubble()
	end
end
function var27._reset_chat_log_canvas_size(arg1) -- Line 1176
	arg1.chat_scrolling_frame.CanvasSize = UDim2.new(1, 0, 0, 10)
end
function var27._clear_chat(arg1) -- Line 1180
	arg1:_reset_chat_log_canvas_size()
	for _, v_11 in ipairs(arg1.chat_scrolling_frame.Content:GetChildren()) do
		if v_11:IsA("TextLabel") then
			v_11:Destroy()
		end
	end
	arg1:_set_unread_messages_count(0)
	arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox.Text = ""
end
function var27._fade_in_speech_bubble(arg1, arg2, arg3) -- Line 1194
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_2 (readonly)
		[2]: var5_result1_upvr_20 (readonly)
	]]
	if arg3 == nil then
		local var339 = false
	end
	arg1.speech_bubble.Size = UDim2.new(0, arg1.speech_bubble_original_length, 0, arg1.speech_bubble.Size.Y.Offset)
	arg1.speech_bubble.Body.TextLabel.Text = arg2
	arg1.speech_bubble.Body.TextLabel.TextTransparency = 1
	arg1.speech_bubble.ImageTransparency = 1
	arg1.speech_bubble_system_message_marker.ImageTransparency = 1
	arg1.speech_bubble.ClickToDismiss.Active = false
	arg1.speech_bubble.Parent = arg1.negotiation_body
	arg1.speech_bubble.Size = arg1.speech_bubble.Size - UDim2.new(0, arg1.speech_bubble_text_original_length - arg1.speech_bubble.Body.TextLabel.TextBounds.X, 0, 0)
	if var339 then
		local speech_bubble = arg1.speech_bubble
		speech_bubble.Size += UDim2.fromOffset(10, 0)
	end
	local TweenInfo_new_result1 = TweenInfo.new(0.5)
	local tbl_3 = {}
	local TextLabel = arg1.speech_bubble.Body.TextLabel
	if var339 then
		TextLabel = var5_result1_upvr_20.new
		TextLabel = TextLabel(arg1.speech_bubble_system_message_marker, TweenInfo_new_result1, {
			ImageTransparency = 0;
		})
	else
		TextLabel = nil
	end
	tbl_3[1] = var5_result1_upvr_20.new(arg1.speech_bubble, TweenInfo_new_result1, {
		ImageTransparency = 0.1;
	})
	tbl_3[2] = var5_result1_upvr_20.new(TextLabel, TweenInfo_new_result1, {
		TextTransparency = 0;
	})
	tbl_3[3] = TextLabel
	var5_result1_upvr_2.all(tbl_3):expect()
	arg1.speech_bubble.ClickToDismiss.Active = true
end
function var27._fade_out_speech_bubble(arg1) -- Line 1232
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_2 (readonly)
		[2]: var5_result1_upvr_20 (readonly)
	]]
	arg1.speech_bubble.ClickToDismiss.Active = false
	local TweenInfo_new_result1_2 = TweenInfo.new(0.5)
	var5_result1_upvr_2.all({var5_result1_upvr_20.new(arg1.speech_bubble, TweenInfo_new_result1_2, {
		ImageTransparency = 1;
	}), var5_result1_upvr_20.new(arg1.speech_bubble.Body.TextLabel, TweenInfo_new_result1_2, {
		TextTransparency = 1;
	}), var5_result1_upvr_20.new(arg1.speech_bubble_system_message_marker, TweenInfo_new_result1_2, {
		ImageTransparency = 1;
	})}):expect()
	arg1.speech_bubble.Parent = nil
end
function var27._create_speech_bubble(arg1, arg2, arg3) -- Line 1251
	--[[ Upvalues[1]:
		[1]: RunService_upvr (readonly)
	]]
	if arg1.negotiation_chat.Visible then
	else
		arg1.current_bubble_message = arg2
		task.spawn(function() -- Line 1258
			--[[ Upvalues[4]:
				[1]: arg1 (readonly)
				[2]: arg2 (readonly)
				[3]: arg3 (readonly)
				[4]: RunService_upvr (copied, readonly)
			]]
			arg1.speech_bubble_critical_section:run(function() -- Line 1259
				--[[ Upvalues[4]:
					[1]: arg2 (copied, readonly)
					[2]: arg1 (copied, readonly)
					[3]: arg3 (copied, readonly)
					[4]: RunService_upvr (copied, readonly)
				]]
				if arg2 ~= arg1.current_bubble_message then
				else
					arg1:_fade_in_speech_bubble(arg2, arg3)
					while os.clock() - os.clock() < 6 and arg2 == arg1.current_bubble_message do
						RunService_upvr.Heartbeat:wait()
					end
					arg1:_fade_out_speech_bubble()
				end
			end)
		end)
	end
end
function var27._hide_speech_bubble(arg1) -- Line 1276
	arg1.current_bubble_message = nil
end
function var27._render_message_in_trade_chat(arg1, arg2, arg3, arg4, arg5, arg6) -- Line 1280
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_21 (readonly)
		[2]: any_GetTranslatorForPlayer_result1_upvr (readonly)
	]]
	-- KONSTANTERROR: [0] 1. Error Block 69 start (CF ANALYSIS FAILED)
	local var359
	if arg1.spectating then return end
	arg1:_destroy_typing_indicator()
	if arg4 == nil then
	end
	if arg5 == nil then
	end
	var359 = math.abs(arg1.chat_scrolling_frame.CanvasSize.Y.Offset - arg1.chat_scrolling_frame.AbsoluteSize.Y - arg1.chat_scrolling_frame.CanvasPosition.Y)
	if var359 >= 40 then
	else
	end
	if arg2 ~= nil then
		var359 = false
	else
		var359 = true
	end
	-- KONSTANTERROR: [0] 1. Error Block 69 end (CF ANALYSIS FAILED)
	-- KONSTANTERROR: [50] 34. Error Block 63 start (CF ANALYSIS FAILED)
	if arg2 == game.Players.LocalPlayer then
	else
	end
	-- KONSTANTERROR: [50] 34. Error Block 63 end (CF ANALYSIS FAILED)
end
function var27._listen_to_global_chat(arg1) -- Line 1366
	--[[ Upvalues[1]:
		[1]: TextChatService_upvr (readonly)
	]]
	TextChatService_upvr.MessageReceived:Connect(function(arg1_12) -- Line 1367
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		-- KONSTANTWARNING: Variable analysis failed. Output will have some incorrect variable assignments
		local TextSource = arg1_12.TextSource
		if TextSource then
			TextSource = game.Players:GetPlayerByUserId(arg1_12.TextSource.UserId)
		end
		if TextSource then
			if arg1_12.Text:gsub("%s+", "") ~= "" then
				local any__get_local_trade_state_result1_7 = arg1:_get_local_trade_state()
			end
		end
		if any__get_local_trade_state_result1_7 and arg1_12.TextSource.CanSend then
			if TextSource == any__get_local_trade_state_result1_7.sender then
				arg1:_render_message_in_trade_chat(any__get_local_trade_state_result1_7.sender, arg1_12.Text)
				return
			end
			if TextSource == any__get_local_trade_state_result1_7.recipient then
				arg1:_render_message_in_trade_chat(any__get_local_trade_state_result1_7.recipient, arg1_12.Text)
			end
		end
	end)
end
local var5_result1_upvr_13 = load_upvr("package:Sift")
function var27._initialize_quick_chat(arg1) -- Line 1380
	--[[ Upvalues[9]:
		[1]: var25_upvr (readonly)
		[2]: var5_result1_upvr_20 (readonly)
		[3]: var5_result1_upvr_17 (readonly)
		[4]: GuiService_upvr (readonly)
		[5]: var5_result1_upvr_13 (readonly)
		[6]: quick_chat_phrases_upvr (readonly)
		[7]: var5_result1_upvr_21 (readonly)
		[8]: var5_result1_upvr_8 (readonly)
		[9]: var5_result1_upvr_4 (readonly)
	]]
	-- KONSTANTWARNING: Variable analysis failed. Output will have some incorrect variable assignments
	local QuickChatGroup_upvr = arg1.negotiation_chat.InputFrame.QuickChatGroup
	local ChatFrame_upvr = QuickChatGroup_upvr.ChatFrame
	local var366
	local function INLINED_6() -- Internal function, doesn't exist in bytecode
		var366 = arg1.negotiation_chat.ChatDisabledQuickChatContainer
		return var366
	end
	if not var25_upvr or not INLINED_6() then
		var366 = ChatFrame_upvr.ButtonContainer
	end
	local function toggle_quick_chat_open_upvr(arg1_13) -- Line 1387, Named "toggle_quick_chat_open"
		--[[ Upvalues[2]:
			[1]: ChatFrame_upvr (readonly)
			[2]: var5_result1_upvr_20 (copied, readonly)
		]]
		if arg1_13 then
			ChatFrame_upvr.Visible = true
		end
		local module = {}
		if arg1_13 then
		else
		end
		module.Scale = 0
		return var5_result1_upvr_20.new(ChatFrame_upvr.UIScale, TweenInfo.new(0.1), module):andThen(function() -- Line 1394
			--[[ Upvalues[2]:
				[1]: arg1_13 (readonly)
				[2]: ChatFrame_upvr (copied, readonly)
			]]
			if not arg1_13 then
				ChatFrame_upvr.Visible = false
			end
		end)
	end
	local function on_hover_end(arg1_14) -- Line 1401
		arg1_14.Frame.ImageLabel.Rotation = 0
	end
	local tbl_27_upvw = {}
	local function on_hover(arg1_15, arg2) -- Line 1405
		--[[ Upvalues[8]:
			[1]: var5_result1_upvr_17 (copied, readonly)
			[2]: var25_upvr (copied, readonly)
			[3]: toggle_quick_chat_open_upvr (readonly)
			[4]: ChatFrame_upvr (readonly)
			[5]: arg1 (readonly)
			[6]: QuickChatGroup_upvr (readonly)
			[7]: GuiService_upvr (copied, readonly)
			[8]: tbl_27_upvw (read and write)
		]]
		arg1_15.Frame.ImageLabel.Rotation = 8
		if not var5_result1_upvr_17.is_using_gamepad() then
		else
			if not var25_upvr then
				game:GetService("ContextActionService"):BindAction("TradeQuickChatClose"..arg2, function(arg1_16, arg2_3) -- Line 1410
					--[[ Upvalues[4]:
						[1]: toggle_quick_chat_open_upvr (copied, readonly)
						[2]: ChatFrame_upvr (copied, readonly)
						[3]: arg1 (copied, readonly)
						[4]: QuickChatGroup_upvr (copied, readonly)
					]]
					if arg2_3 ~= Enum.UserInputState.Begin then
					else
						toggle_quick_chat_open_upvr(not ChatFrame_upvr.Visible)
						arg1.watch:select_object(QuickChatGroup_upvr.QuickChatOpen)
					end
				end, false, Enum.KeyCode.ButtonB)
			end
			local var372_upvw
			var372_upvw = GuiService_upvr:GetPropertyChangedSignal("SelectedObject"):Connect(function() -- Line 1419
				--[[ Upvalues[7]:
					[1]: GuiService_upvr (copied, readonly)
					[2]: arg1_15 (readonly)
					[3]: var372_upvw (read and write)
					[4]: var25_upvr (copied, readonly)
					[5]: arg2 (readonly)
					[6]: tbl_27_upvw (copied, read and write)
					[7]: toggle_quick_chat_open_upvr (copied, readonly)
				]]
				if GuiService_upvr.SelectedObject == arg1_15 then
				else
					var372_upvw:Disconnect()
					arg1_15.Frame.ImageLabel.Rotation = 0
					if not var25_upvr then
						game:GetService("ContextActionService"):UnbindAction("TradeQuickChatClose"..arg2)
						if not table.find(tbl_27_upvw, GuiService_upvr.SelectedObject) then
							toggle_quick_chat_open_upvr(false)
						end
					end
				end
			end)
		end
	end
	var366.Visible = true
	arg1.negotiation_chat.InputFrame.Visible = not var25_upvr
	local tbl_28 = {
		icons = var5_result1_upvr_13.Dictionary.map(quick_chat_phrases_upvr, function(arg1_17) -- Line 1440
			--[[ Upvalues[1]:
				[1]: var25_upvr (copied, readonly)
			]]
			local var375
			local function INLINED_7() -- Internal function, doesn't exist in bytecode
				var375 = arg1_17.icon_large
				return var375
			end
			if not var25_upvr or not INLINED_7() then
				var375 = arg1_17.icon_small
			end
			return var375
		end);
		on_hover = on_hover;
		on_hover_end = on_hover_end;
	}
	local var376_upvw = (-math.huge)
	local function mouse_button1_down(arg1_18, arg2) -- Line 1445
		--[[ Upvalues[5]:
			[1]: quick_chat_phrases_upvr (copied, readonly)
			[2]: var5_result1_upvr_21 (copied, readonly)
			[3]: var376_upvw (read and write)
			[4]: arg1 (readonly)
			[5]: var5_result1_upvr_8 (copied, readonly)
		]]
		if not quick_chat_phrases_upvr[arg2] then
			return false
		end
		local any_get_setting_client_result1_4 = var5_result1_upvr_21.get_setting_client({
			setting_id = "trade_chat";
		})
		if any_get_setting_client_result1_4 == "None" or any_get_setting_client_result1_4 == "System Only" then
			if 4 < tick() - var376_upvw then
				var376_upvw = tick()
				arg1:_render_message_in_trade_chat(nil, "You currently have Quick Replies disabled.", nil, true)
			end
		else
			var5_result1_upvr_8.get("TradeAPI/SendQuickChat"):FireServer(arg1:_get_partner(), arg2)
			arg1:_render_message_in_trade_chat(game.Players.LocalPlayer, quick_chat_phrases_upvr[arg2].text, nil, nil, true)
		end
	end
	tbl_28.mouse_button1_down = mouse_button1_down
	local tbl_8 = {
		up = arg1.negotiation_chat.ChatLog.ScrollComplex.ScrollingFrame;
	}
	if not var25_upvr then
	else
	end
	tbl_8.down = nil
	tbl_8.left = nil
	tbl_8.right = nil
	tbl_28.next_selections = tbl_8
	tbl_28.cooldown_progression = var5_result1_upvr_4.trade_quick_chat_cooldown_progression
	arg1.quick_chat_emojis = arg1.UIManager.wrap(var366, "EmojiGrid"):start(tbl_28)
	tbl_27_upvw = arg1.quick_chat_emojis:get_emoji_buttons()
	local var380_upvw = tbl_27_upvw
	if not var25_upvr then
		ChatFrame_upvr:GetPropertyChangedSignal("Visible"):connect(function() -- Line 1472
			--[[ Upvalues[5]:
				[1]: var5_result1_upvr_17 (copied, readonly)
				[2]: ChatFrame_upvr (readonly)
				[3]: var380_upvw (read and write)
				[4]: QuickChatGroup_upvr (readonly)
				[5]: arg1 (readonly)
			]]
			-- KONSTANTERROR: [0] 1. Error Block 1 start (CF ANALYSIS FAILED)
			-- KONSTANTERROR: [0] 1. Error Block 1 end (CF ANALYSIS FAILED)
			-- KONSTANTERROR: [5] 5. Error Block 2 start (CF ANALYSIS FAILED)
			do
				return
			end
			-- KONSTANTERROR: [5] 5. Error Block 2 end (CF ANALYSIS FAILED)
			-- KONSTANTERROR: [6] 6. Error Block 3 start (CF ANALYSIS FAILED)
			-- KONSTANTERROR: [6] 6. Error Block 3 end (CF ANALYSIS FAILED)
		end)
	end
	arg1.negotiation_chat:GetPropertyChangedSignal("Visible"):connect(function() -- Line 1486
		--[[ Upvalues[5]:
			[1]: var25_upvr (copied, readonly)
			[2]: arg1 (readonly)
			[3]: var5_result1_upvr_17 (copied, readonly)
			[4]: var380_upvw (read and write)
			[5]: ChatFrame_upvr (readonly)
		]]
		if var25_upvr then
			arg1.negotiation_body.Accept.Visible = not arg1.negotiation_chat.Visible
			arg1.negotiation_body.Decline.Visible = not arg1.negotiation_chat.Visible
			if var5_result1_upvr_17.is_using_gamepad() and arg1.negotiation_chat.Visible and var380_upvw[1] then
				arg1.watch:select_object(var380_upvw[1])
			end
		end
		ChatFrame_upvr.Visible = false
		ChatFrame_upvr.UIScale.Scale = 0
	end)
	if not var25_upvr then
		QuickChatGroup_upvr.QuickChatOpen.MouseButton1Down:Connect(function() -- Line 1501
			--[[ Upvalues[2]:
				[1]: toggle_quick_chat_open_upvr (readonly)
				[2]: ChatFrame_upvr (readonly)
			]]
			toggle_quick_chat_open_upvr(not ChatFrame_upvr.Visible)
		end)
		ChatFrame_upvr.Size = UDim2.fromOffset(#quick_chat_phrases_upvr * 45 + 35, ChatFrame_upvr.AbsoluteSize.Y)
		arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox.Focused:Connect(function() -- Line 1506
			--[[ Upvalues[1]:
				[1]: toggle_quick_chat_open_upvr (readonly)
			]]
			toggle_quick_chat_open_upvr(false)
		end)
	end
	ChatFrame_upvr.Visible = false
	var5_result1_upvr_8.get("TradeAPI/QuickChatReceived").OnClientEvent:connect(function(arg1_19, arg2) -- Line 1513
		--[[ Upvalues[2]:
			[1]: arg1 (readonly)
			[2]: quick_chat_phrases_upvr (copied, readonly)
		]]
		if arg1:_get_partner() ~= arg1_19 then
		else
			arg1:_render_message_in_trade_chat(arg1_19, quick_chat_phrases_upvr[arg2].text, nil, nil, true)
		end
	end)
	arg1.chat_scrolling_frame.InputBegan:Connect(function(arg1_20) -- Line 1519
		--[[ Upvalues[1]:
			[1]: toggle_quick_chat_open_upvr (readonly)
		]]
		-- KONSTANTERROR: [0] 1. Error Block 1 start (CF ANALYSIS FAILED)
		-- KONSTANTERROR: [0] 1. Error Block 1 end (CF ANALYSIS FAILED)
		-- KONSTANTERROR: [6] 4. Error Block 8 start (CF ANALYSIS FAILED)
		if arg1_20.UserInputType == Enum.UserInputType.Touch then
			-- KONSTANTERROR: [12] 7. Error Block 6 start (CF ANALYSIS FAILED)
			toggle_quick_chat_open_upvr(false)
			-- KONSTANTERROR: [12] 7. Error Block 6 end (CF ANALYSIS FAILED)
		end
		-- KONSTANTERROR: [6] 4. Error Block 8 end (CF ANALYSIS FAILED)
	end)
end
local trade_spectate_reactions_upvr = var5_result1_upvr_4.trade_spectate_reactions
local load_upvr_result1_upvr_2 = load_upvr("Spring")
function var27._initialize_spectate(arg1) -- Line 1526
	--[[ Upvalues[7]:
		[1]: var5_result1_upvr_17 (readonly)
		[2]: trade_spectate_reactions_upvr (readonly)
		[3]: var5_result1_upvr_20 (readonly)
		[4]: load_upvr_result1_upvr_2 (readonly)
		[5]: var5_result1_upvr_2 (readonly)
		[6]: RunService_upvr (readonly)
		[7]: var5_result1_upvr_8 (readonly)
	]]
	-- KONSTANTERROR: [0] 1. Error Block 1 start (CF ANALYSIS FAILED)
	arg1:_toggle_spectate(false)
	local any_get_platform_result1 = var5_result1_upvr_17.get_platform()
	-- KONSTANTERROR: [0] 1. Error Block 1 end (CF ANALYSIS FAILED)
	-- KONSTANTERROR: [15] 11. Error Block 11 start (CF ANALYSIS FAILED)
	if any_get_platform_result1 == var5_result1_upvr_17.platform.tablet then
		-- KONSTANTERROR: [22] 15. Error Block 9 start (CF ANALYSIS FAILED)
		arg1.spectate_frame.EmojiFrame.Size = UDim2.fromOffset(#trade_spectate_reactions_upvr * 35 + 5, 40)
		-- KONSTANTERROR: [22] 15. Error Block 9 end (CF ANALYSIS FAILED)
	else
		arg1.spectate_frame.EmojiFrame.Size = UDim2.fromOffset(#trade_spectate_reactions_upvr * 48 + 8, 47)
	end
	local tbl_4_upvr = {}
	local ReactionFrame_upvr = arg1.spectate_frame.ReactionFrame
	local ReactionTemplate_upvr = ReactionFrame_upvr.ReactionTemplate
	ReactionTemplate_upvr.Parent = nil
	ReactionFrame_upvr.Visible = true
	local function display_reaction_upvr(arg1_21) -- Line 1542, Named "display_reaction"
		--[[ Upvalues[8]:
			[1]: trade_spectate_reactions_upvr (copied, readonly)
			[2]: ReactionTemplate_upvr (readonly)
			[3]: ReactionFrame_upvr (readonly)
			[4]: var5_result1_upvr_20 (copied, readonly)
			[5]: load_upvr_result1_upvr_2 (copied, readonly)
			[6]: tbl_4_upvr (readonly)
			[7]: var5_result1_upvr_2 (copied, readonly)
			[8]: RunService_upvr (copied, readonly)
		]]
		if not trade_spectate_reactions_upvr[arg1_21] then
		else
			local clone_3_upvr = ReactionTemplate_upvr:Clone()
			clone_3_upvr.Image = trade_spectate_reactions_upvr[arg1_21]
			clone_3_upvr.Parent = ReactionFrame_upvr
			clone_3_upvr.ImageTransparency = 1
			clone_3_upvr.Size = UDim2.fromScale(0, 0)
			var5_result1_upvr_20.new(clone_3_upvr, TweenInfo.new(0.4, Enum.EasingStyle.Sine, Enum.EasingDirection.In), {
				ImageTransparency = 0;
				Size = ReactionTemplate_upvr.Size;
			})
			local random_state = Random.new()
			local any_NextNumber_result1_upvr_2 = random_state:NextNumber(2, 3.5)
			local any_new_result1_upvr = load_upvr_result1_upvr_2.new(random_state:NextNumber(0.35, 0.45), random_state:NextNumber(1.1, 1.25), -0.5)
			any_new_result1_upvr:set_goal(random_state:NextNumber(0.1, 0.9))
			local tick_result1_upvr = tick()
			local any_NextNumber_result1_upvr = random_state:NextNumber(0.23, 0.29)
			local var401_upvr = any_NextNumber_result1_upvr_2 * random_state:NextNumber(0.65, 0.8)
			tbl_4_upvr[clone_3_upvr] = var5_result1_upvr_2.fromEvent(RunService_upvr.Heartbeat, function(arg1_22) -- Line 1567
				--[[ Upvalues[6]:
					[1]: tick_result1_upvr (readonly)
					[2]: any_NextNumber_result1_upvr_2 (readonly)
					[3]: any_new_result1_upvr (readonly)
					[4]: clone_3_upvr (readonly)
					[5]: any_NextNumber_result1_upvr (readonly)
					[6]: var401_upvr (readonly)
				]]
				local var402 = tick() - tick_result1_upvr
				if any_NextNumber_result1_upvr_2 <= var402 then
					return true
				end
				any_new_result1_upvr:update(arg1_22)
				clone_3_upvr.Position = UDim2.fromScale(any_new_result1_upvr:get_position(), clone_3_upvr.Position.Y.Scale - any_NextNumber_result1_upvr * arg1_22)
				if var401_upvr <= var402 then
					clone_3_upvr.ImageTransparency = (var402 - var401_upvr) / (any_NextNumber_result1_upvr_2 - var401_upvr)
				end
				return false
			end):finally(function() -- Line 1584
				--[[ Upvalues[2]:
					[1]: tbl_4_upvr (copied, readonly)
					[2]: clone_3_upvr (readonly)
				]]
				tbl_4_upvr[clone_3_upvr] = nil
				clone_3_upvr:Destroy()
			end)
		end
	end
	local any_start_result1_upvr = arg1.UIManager.wrap(arg1.spectate_frame.EmojiFrame.EmojiContainer, "EmojiGrid"):start({
		icons = trade_spectate_reactions_upvr;
		on_hover = function(arg1_23) -- Line 1592, Named "on_hover"
			arg1_23.Frame.ImageLabel.Rotation = 8
		end;
		on_hover_end = function(arg1_24) -- Line 1595, Named "on_hover_end"
			arg1_24.Frame.ImageLabel.Rotation = 0
		end;
		mouse_button1_down = function(arg1_25, arg2) -- Line 1598, Named "mouse_button1_down"
			--[[ Upvalues[2]:
				[1]: display_reaction_upvr (readonly)
				[2]: var5_result1_upvr_8 (copied, readonly)
			]]
			display_reaction_upvr(arg2)
			var5_result1_upvr_8.get("TradeAPI/ReactToTrade"):FireServer(arg2)
		end;
		next_selections = {
			up = nil;
			down = arg1.spectate_frame.Close;
			left = arg1.spectate_frame.Close;
			right = nil;
		};
		cooldown_progression = {0.45};
	})
	arg1.spectate_frame:GetPropertyChangedSignal("Visible"):connect(function() -- Line 1611
		--[[ Upvalues[4]:
			[1]: var5_result1_upvr_17 (copied, readonly)
			[2]: arg1 (readonly)
			[3]: any_start_result1_upvr (readonly)
			[4]: tbl_4_upvr (readonly)
		]]
		if var5_result1_upvr_17.is_using_gamepad() and arg1.spectate_frame.Visible then
			local any_get_emoji_buttons_result1_2 = any_start_result1_upvr:get_emoji_buttons()
			if any_get_emoji_buttons_result1_2[1] and any_get_emoji_buttons_result1_2[1]:IsDescendantOf(game.Players.LocalPlayer.PlayerGui) then
				arg1.watch:select_object(any_get_emoji_buttons_result1_2[1])
			end
		end
		for _, v_12 in tbl_4_upvr do
			v_12:cancel()
		end
	end)
	local tbl_6 = {}
	local function mouse_button1_click() -- Line 1627
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_overwrite_local_trade_state(nil)
		arg1.UIManager.set_app_visibility(arg1.ClassName, false)
	end
	tbl_6.mouse_button1_click = mouse_button1_click
	arg1.UIManager.wrap(arg1.spectate_frame.Close, "DepthButton"):start(tbl_6)
	var5_result1_upvr_8.get("TradeAPI/TradeReactedTo").OnClientEvent:connect(function(arg1_26, arg2) -- Line 1633
		--[[ Upvalues[2]:
			[1]: arg1 (readonly)
			[2]: display_reaction_upvr (readonly)
		]]
		local any__get_local_trade_state_result1_8 = arg1:_get_local_trade_state()
		if not any__get_local_trade_state_result1_8 or any__get_local_trade_state_result1_8.trade_id ~= arg1_26 then
		else
			display_reaction_upvr(arg2)
		end
	end)
	arg1.spectate_frame.Visible = true
	-- KONSTANTERROR: [15] 11. Error Block 11 end (CF ANALYSIS FAILED)
end
function var27._toggle_spectate(arg1, arg2) -- Line 1643
	--[[ Upvalues[2]:
		[1]: var5_result1_upvr_8 (readonly)
		[2]: var5_result1_upvr_17 (readonly)
	]]
	if arg1.spectating then
		if not arg2 then
			var5_result1_upvr_8.get("TradeAPI/SpectateTrade"):FireServer(false)
		end
	end
	arg1.spectating = arg2
	arg1.my_negotiation_offer_pane:toggle_ability_to_add_and_remove_items(not arg1.spectating)
	arg1.negotiation_body.Accept.Visible = not arg1.spectating
	arg1.negotiation_body.Decline.Visible = not arg1.spectating
	local var418 = not arg1.spectating
	if var418 then
		if var5_result1_upvr_17.get_platform() == var5_result1_upvr_17.platform.console then
			var418 = false
		else
			var418 = true
		end
	end
	arg1.negotiation_body.ChatToggle.Visible = var418
	arg1.confirmation_frame.Accept.Visible = not arg1.spectating
	arg1.confirmation_frame.Decline.Visible = not arg1.spectating
	arg1.spectate_frame.Close.Visible = arg1.spectating
	arg1.spectate_frame.EmojiFrame.Visible = arg1.spectating
	arg1.speech_bubble.Parent = nil
end
local load_upvr_result1_upvr = load_upvr("Maid")
local class_ChatInputBarConfiguration_upvr = TextChatService_upvr:FindFirstChildOfClass("ChatInputBarConfiguration")
function var27._listen_for_typing(arg1, arg2) -- Line 1667
	--[[ Upvalues[3]:
		[1]: var5_result1_upvr_8 (readonly)
		[2]: load_upvr_result1_upvr (readonly)
		[3]: class_ChatInputBarConfiguration_upvr (readonly)
	]]
	if arg1.typing_listener_maid then
		arg1.typing_listener_maid:Destroy()
	end
	if not arg2 then
	else
		local var421_upvw = false
		local function _(arg1_27) -- Line 1675, Named "set_is_typing"
			--[[ Upvalues[2]:
				[1]: var421_upvw (read and write)
				[2]: var5_result1_upvr_8 (copied, readonly)
			]]
			if var421_upvw == arg1_27 then
			else
				var421_upvw = arg1_27
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end
		arg1.typing_listener_maid = load_upvr_result1_upvr.new()
		arg1.typing_listener_maid:GiveTask(function() -- Line 1685
			--[[ Upvalues[2]:
				[1]: var421_upvw (read and write)
				[2]: var5_result1_upvr_8 (copied, readonly)
			]]
			if var421_upvw == false then
			else
				var421_upvw = false
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end)
		local TextBox_2_upvr = arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox
		arg1.typing_listener_maid:GiveTask(TextBox_2_upvr.Focused:Connect(function() -- Line 1690
			--[[ Upvalues[3]:
				[1]: TextBox_2_upvr (readonly)
				[2]: var421_upvw (read and write)
				[3]: var5_result1_upvr_8 (copied, readonly)
			]]
			local var425
			if TextBox_2_upvr.Text == "" then
				var425 = false
			else
				var425 = true
			end
			if var421_upvw == var425 then
			else
				var421_upvw = var425
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end))
		arg1.typing_listener_maid:GiveTask(TextBox_2_upvr:GetPropertyChangedSignal("Text"):Connect(function() -- Line 1694
			--[[ Upvalues[3]:
				[1]: TextBox_2_upvr (readonly)
				[2]: var421_upvw (read and write)
				[3]: var5_result1_upvr_8 (copied, readonly)
			]]
			local var427
			if TextBox_2_upvr.Text == "" then
				var427 = false
			else
				var427 = true
			end
			if var421_upvw == var427 then
			else
				var421_upvw = var427
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end))
		arg1.typing_listener_maid:GiveTask(TextBox_2_upvr.FocusLost:Connect(function() -- Line 1698
			--[[ Upvalues[2]:
				[1]: var421_upvw (read and write)
				[2]: var5_result1_upvr_8 (copied, readonly)
			]]
			if var421_upvw == false then
			else
				var421_upvw = false
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end))
		arg1.typing_listener_maid:GiveTask(class_ChatInputBarConfiguration_upvr:GetPropertyChangedSignal("IsFocused"):Connect(function() -- Line 1702
			--[[ Upvalues[3]:
				[1]: class_ChatInputBarConfiguration_upvr (copied, readonly)
				[2]: var421_upvw (read and write)
				[3]: var5_result1_upvr_8 (copied, readonly)
			]]
			task.wait(0.1)
			local IsFocused = class_ChatInputBarConfiguration_upvr.IsFocused
			if var421_upvw == IsFocused then
			else
				var421_upvw = IsFocused
				var5_result1_upvr_8.get("TradeAPI/ToggleTyping"):FireServer(var421_upvw)
			end
		end))
	end
end
function var27._destroy_typing_indicator(arg1) -- Line 1708
	if not arg1.typing_indicator_label then
	else
		arg1.typing_indicator_label:Destroy()
		arg1.typing_indicator_label = nil
		arg1.chat_scrolling_frame.CanvasSize = arg1.chat_scrolling_frame.CanvasSize - UDim2.new(0, 0, 0, arg1.typing_indicator_label.Size.Y.Offset)
	end
end
local var5_result1_upvr_7 = load_upvr("MuteHandler")
function var27._initialize_typing_indicator(arg1) -- Line 1718
	--[[ Upvalues[7]:
		[1]: var5_result1_upvr_21 (readonly)
		[2]: any_GetTranslatorForPlayer_result1_upvr (readonly)
		[3]: var5_result1_upvr_2 (readonly)
		[4]: var5_result1_upvr_20 (readonly)
		[5]: var5_result1_upvr_8 (readonly)
		[6]: var5_result1_upvr_7 (readonly)
		[7]: var25_upvr (readonly)
	]]
	local tbl_26 = {
		setting_id = "trade_chat";
	}
	local any_get_setting_client_result1_3 = var5_result1_upvr_21.get_setting_client(tbl_26)
	tbl_26 = true
	local var434_upvw = tbl_26
	if any_get_setting_client_result1_3 ~= "All" then
		if any_get_setting_client_result1_3 ~= "Partner Only" then
			var434_upvw = false
		else
			var434_upvw = true
		end
	end
	var5_result1_upvr_21.promise_setting_changed_signal("trade_chat"):andThen(function(arg1_28) -- Line 1721
		--[[ Upvalues[1]:
			[1]: var434_upvw (read and write)
		]]
		arg1_28:Connect(function(arg1_29) -- Line 1722
			--[[ Upvalues[1]:
				[1]: var434_upvw (copied, read and write)
			]]
			local var437 = true
			if arg1_29 ~= "All" then
				if arg1_29 ~= "Partner Only" then
					var437 = false
				else
					var437 = true
				end
			end
			var434_upvw = var437
		end)
	end)
	local function create_typing_message_upvr(arg1_30, arg2) -- Line 1727, Named "create_typing_message"
		--[[ Upvalues[1]:
			[1]: any_GetTranslatorForPlayer_result1_upvr (copied, readonly)
		]]
		local any_Translate_result1 = any_GetTranslatorForPlayer_result1_upvr:Translate(workspace, string.format("<b>%s</b> is typing", arg1_30.Name:lower()))
		for _ = 1, arg2 do
			any_Translate_result1 = any_Translate_result1..'.'
		end
		return string.format("<i>%s</i>", any_Translate_result1)
	end
	local function create_typing_label_upvr(arg1_31) -- Line 1738, Named "create_typing_label"
		--[[ Upvalues[2]:
			[1]: arg1 (readonly)
			[2]: create_typing_message_upvr (readonly)
		]]
		local var441
		if math.abs(arg1.chat_scrolling_frame.CanvasSize.Y.Offset - arg1.chat_scrolling_frame.AbsoluteSize.Y - arg1.chat_scrolling_frame.CanvasPosition.Y) >= 40 then
			var441 = false
		else
			var441 = true
		end
		local clone = arg1.chat_message_template:Clone()
		clone.Name = "TypingMessage"
		clone.Text = create_typing_message_upvr(arg1_31, 0)
		clone.TextColor3 = Color3.fromRGB(150, 150, 150)
		clone.TextSize = 22
		clone.TextTransparency = 1
		clone.LayoutOrder = 1
		clone.Parent = arg1.chat_scrolling_frame.Content
		local Y_2 = clone.TextBounds.Y
		clone.Size = UDim2.new(1, 0, 0, Y_2)
		arg1.chat_scrolling_frame.CanvasSize = arg1.chat_scrolling_frame.CanvasSize + UDim2.new(0, 0, 0, Y_2)
		if var441 then
			arg1.chat_scrolling_frame.CanvasPosition = Vector2.new(0, arg1.chat_scrolling_frame.CanvasSize.Y.Offset - arg1.chat_scrolling_frame.AbsoluteSize.Y)
		end
		return clone
	end
	local any_resolve_result1_upvw = var5_result1_upvr_2.resolve()
	local function _(arg1_32, arg2, arg3) -- Line 1765, Named "fade_label"
		--[[ Upvalues[3]:
			[1]: any_resolve_result1_upvw (read and write)
			[2]: var5_result1_upvr_2 (copied, readonly)
			[3]: var5_result1_upvr_20 (copied, readonly)
		]]
		any_resolve_result1_upvw:cancel()
		arg1_32.TextTransparency = arg1_32.TextTransparency
		any_resolve_result1_upvw = var5_result1_upvr_2.delay(arg3):andThen(function() -- Line 1770
			--[[ Upvalues[3]:
				[1]: var5_result1_upvr_20 (copied, readonly)
				[2]: arg1_32 (readonly)
				[3]: arg2 (readonly)
			]]
			local module_2 = {}
			module_2.TextTransparency = arg2
			return var5_result1_upvr_20.new(arg1_32, TweenInfo.new(0.3), module_2)
		end)
		return any_resolve_result1_upvw
	end
	local var448_upvw = false
	local any_resolve_result1_upvw_2 = var5_result1_upvr_2.resolve()
	local any_resolve_result1_upvw_3 = var5_result1_upvr_2.resolve()
	var5_result1_upvr_8.get("TradeAPI/TypingToggled").OnClientEvent:connect(function(arg1_33, arg2) -- Line 1779
		--[[ Upvalues[12]:
			[1]: var5_result1_upvr_7 (copied, readonly)
			[2]: var448_upvw (read and write)
			[3]: var434_upvw (read and write)
			[4]: var25_upvr (copied, readonly)
			[5]: arg1 (readonly)
			[6]: create_typing_label_upvr (readonly)
			[7]: any_resolve_result1_upvw_2 (read and write)
			[8]: var5_result1_upvr_2 (copied, readonly)
			[9]: create_typing_message_upvr (readonly)
			[10]: any_resolve_result1_upvw_3 (read and write)
			[11]: var5_result1_upvr_20 (copied, readonly)
			[12]: any_resolve_result1_upvw (read and write)
		]]
		local var451
		if var5_result1_upvr_7.is_muted(arg1_33) then
			var451 = false
		end
		if var448_upvw == var451 then
		else
			var448_upvw = var451
			if var451 and var434_upvw and not var25_upvr then
				if not arg1.typing_indicator_label then
					arg1.typing_indicator_label = create_typing_label_upvr(arg1_33)
					any_resolve_result1_upvw_2 = var5_result1_upvr_2.new(function(arg1_34, arg2_4, arg3) -- Line 1790
						--[[ Upvalues[3]:
							[1]: arg1 (copied, readonly)
							[2]: create_typing_message_upvr (copied, readonly)
							[3]: arg1_33 (readonly)
						]]
						while arg1.typing_indicator_label and not arg3() do
							arg1.typing_indicator_label.Text = create_typing_message_upvr(arg1_33, 0 % 3 + 1)
							task.wait(0.8)
						end
					end)
				end
				if any_resolve_result1_upvw_3:getStatus() ~= var5_result1_upvr_2.Status.Started then
					any_resolve_result1_upvw_3 = var5_result1_upvr_2.new(function(arg1_35, arg2_5, arg3) -- Line 1801
						--[[ Upvalues[2]:
							[1]: arg1 (copied, readonly)
							[2]: var5_result1_upvr_20 (copied, readonly)
						]]
						while true do
							for i_19 = 1, 3 do
								var5_result1_upvr_20.new(arg1.negotiation_body.ChatToggle.TypingIndicator:FindFirstChild(i_19), TweenInfo.new(0.45, Enum.EasingStyle.Sine, Enum.EasingDirection.Out, 0, true), {
									Size = UDim2.fromOffset(6, 6);
								}):await()
								task.wait(0.1)
								if arg3() then return end
							end
						end
					end)
				end
				local typing_indicator_label_upvr = arg1.typing_indicator_label
				any_resolve_result1_upvw:cancel()
				typing_indicator_label_upvr.TextTransparency = typing_indicator_label_upvr.TextTransparency
				local var461_upvr = 0
				any_resolve_result1_upvw = var5_result1_upvr_2.delay(0.15):andThen(function() -- Line 1770
					--[[ Upvalues[3]:
						[1]: var5_result1_upvr_20 (copied, readonly)
						[2]: typing_indicator_label_upvr (readonly)
						[3]: var461_upvr (readonly)
					]]
					return var5_result1_upvr_20.new(typing_indicator_label_upvr, TweenInfo.new(0.3), {
						TextTransparency = var461_upvr;
					})
				end)
				return
			end
			typing_indicator_label_upvr = arg1.typing_indicator_label
			if typing_indicator_label_upvr then
				local typing_indicator_label_upvr_2 = arg1.typing_indicator_label
				any_resolve_result1_upvw:cancel()
				typing_indicator_label_upvr_2.TextTransparency = typing_indicator_label_upvr_2.TextTransparency
				local var462_upvr = 1
				function var461_upvr() -- Line 1770
					--[[ Upvalues[3]:
						[1]: var5_result1_upvr_20 (copied, readonly)
						[2]: typing_indicator_label_upvr_2 (readonly)
						[3]: var462_upvr (readonly)
					]]
					return var5_result1_upvr_20.new(typing_indicator_label_upvr_2, TweenInfo.new(0.3), {
						TextTransparency = var462_upvr;
					})
				end
				any_resolve_result1_upvw = var5_result1_upvr_2.delay(1):andThen(var461_upvr)
				typing_indicator_label_upvr = any_resolve_result1_upvw
				typing_indicator_label_upvr = typing_indicator_label_upvr:andThen
				typing_indicator_label_upvr(function() -- Line 1818
					--[[ Upvalues[3]:
						[1]: any_resolve_result1_upvw_2 (copied, read and write)
						[2]: any_resolve_result1_upvw_3 (copied, read and write)
						[3]: arg1 (copied, readonly)
					]]
					any_resolve_result1_upvw_2:cancel()
					any_resolve_result1_upvw_3:cancel()
					arg1:_destroy_typing_indicator()
				end)
				return
			end
			typing_indicator_label_upvr = any_resolve_result1_upvw_3:cancel
			typing_indicator_label_upvr()
		end
	end)
end
function var27._create_system_message_marker(arg1) -- Line 1831
	local ImageLabel = Instance.new("ImageLabel")
	ImageLabel.Name = "SystemMessageMarker"
	ImageLabel.BackgroundTransparency = 1
	ImageLabel.ImageTransparency = 1
	ImageLabel.BorderSizePixel = 0
	ImageLabel.Image = "rbxassetid://12198175963"
	ImageLabel.Size = UDim2.new(0, 40, 0, 40)
	ImageLabel.Position = UDim2.new(0, 8, 0, 8)
	ImageLabel.AnchorPoint = Vector2.new(0.5, 0.5)
	ImageLabel.Parent = arg1.speech_bubble
	return ImageLabel
end
function var27.refresh(arg1, arg2) -- Line 1846
	local any_is_closed_result1 = arg1.UIManager.is_closed({"StickerRewardsApp"})
	if not arg2[arg1.ClassName] then
		any_is_closed_result1 = false
	end
	arg1:set_visibility(any_is_closed_result1)
end
local var5_result1_upvr_15 = load_upvr("CriticalSection")
local load_upvr_result1_upvr_4 = load_upvr("CountdownClock")
local var5_result1_upvr = load_upvr("TradeExcluder")
function var27.start(arg1) -- Line 1858
	--[[ Upvalues[13]:
		[1]: var5_result1_upvr_2 (readonly)
		[2]: var5_result1_upvr_15 (readonly)
		[3]: tbl_32_upvr (readonly)
		[4]: tbl_12_upvr (readonly)
		[5]: var5_result1_upvr_16 (readonly)
		[6]: var5_result1_upvr_17 (readonly)
		[7]: RunService_upvr (readonly)
		[8]: load_upvr_result1_upvr_4 (readonly)
		[9]: load_upvr_result1_upvr_3 (readonly)
		[10]: var5_result1_upvr_8 (readonly)
		[11]: var5_result1_upvr (readonly)
		[12]: var5_result1_upvr_5 (readonly)
		[13]: var5_result1_upvr_18 (readonly)
	]]
	arg1.spectating = false
	arg1.confirmation_frame = arg1.instance.Frame.ConfirmationFrame
	arg1.negotiation_frame = arg1.instance.Frame.NegotiationFrame
	arg1.spectate_frame = arg1.instance.Frame.SpectateFrame
	arg1.negotiation_body = arg1.negotiation_frame.Body
	arg1.negotiation_chat = arg1.negotiation_frame.ChatFrame
	arg1.chat_scrolling_frame = arg1.negotiation_chat.ChatLog.ScrollComplex.ScrollingFrame
	arg1:_reset_chat_log_canvas_size()
	arg1.chat_message_template = arg1.chat_scrolling_frame.Content.MessageTemplate
	arg1.chat_message_template.Parent = nil
	arg1.speech_bubble = arg1.negotiation_body.SpeechBubble
	arg1.speech_bubble.Parent = nil
	arg1.speech_bubble_original_length = arg1.speech_bubble.Size.X.Offset
	arg1.speech_bubble_text_original_length = arg1.speech_bubble.Body.TextLabel.AbsoluteSize.X
	arg1.update_partner_icons_promise = var5_result1_upvr_2.resolve()
	arg1.update_my_icons_promise = var5_result1_upvr_2.resolve()
	local Body = arg1.speech_bubble.Body
	Body.AnchorPoint = Vector2.new(1, 0)
	Body.Position = UDim2.new(1, -8, 0, 2)
	Body.TextLabel.TextXAlignment = Enum.TextXAlignment.Right
	arg1.speech_bubble_system_message_marker = arg1:_create_system_message_marker()
	arg1:_set_unread_messages_count(0)
	arg1.speech_bubble_critical_section = var5_result1_upvr_15.new()
	arg1.negotiation_partner_name_label = arg1.negotiation_frame.Header.PartnerFrame.NameLabel
	arg1.negotiation_my_name_label = arg1.negotiation_frame.Header.YouFrame.NameLabel
	arg1.negotiation_partner_icon = arg1.negotiation_frame.Header.PartnerFrame.Icon
	arg1.negotiation_my_icon = arg1.negotiation_frame.Header.YouFrame.Icon
	arg1.negotiation_my_profile_icon = arg1.negotiation_frame.Header.YouFrame.ProfileIcon
	arg1.negotiation_partner_profile_icon = arg1.negotiation_frame.Header.PartnerFrame.ProfileIcon
	arg1.my_profile_button = arg1.UIManager.wrap(arg1.negotiation_frame.Header.ProfileButtonMe, "CustomButton")
	local tbl_18 = {}
	local function mouse_button1_click() -- Line 1908
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		local any__get_my_player_result1 = arg1:_get_my_player()
		if not any__get_my_player_result1 then
		else
			arg1.UIManager.apps.PlayerProfileApp:open_player_profile_for_user_id(any__get_my_player_result1.UserId)
		end
	end
	tbl_18.mouse_button1_click = mouse_button1_click
	arg1.my_profile_button:start(tbl_18)
	arg1.partner_profile_button = arg1.UIManager.wrap(arg1.negotiation_frame.Header.ProfileButtonPartner, "CustomButton")
	local tbl_25 = {}
	local function mouse_button1_click() -- Line 1917
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		local any__get_partner_result1 = arg1:_get_partner()
		if not any__get_partner_result1 then
		else
			arg1.UIManager.apps.PlayerProfileApp:open_player_profile_for_user_id(any__get_partner_result1.UserId)
		end
	end
	tbl_25.mouse_button1_click = mouse_button1_click
	arg1.partner_profile_button:start(tbl_25)
	arg1.confirmation_partner_name_label = arg1.confirmation_frame.PartnerLabel
	arg1.confirmation_my_name_label = arg1.confirmation_frame.YouLabel
	arg1.confirmation_partner_icon = arg1.confirmation_frame.PartnerIcon
	arg1.confirmation_my_icon = arg1.confirmation_frame.YouIcon
	arg1.negotiation_accept_button_label = arg1.negotiation_body.Accept.Face.TextLabel
	arg1.negotiation_trade_icon = arg1.negotiation_body.TradeIcon
	local tbl_5 = {
		num_condensed_slots = 4;
		num_slots = 18;
		should_tween_mobile_layout = true;
		mobile_layout_properties = tbl_32_upvr;
		can_add_and_remove_items = true;
	}
	tbl_5.app = arg1
	tbl_5.optional_xbox_tablet_parent_override = arg1.instance.Frame
	tbl_5.force_display_post_trade_values = false
	arg1.my_negotiation_offer_pane = arg1.UIManager.wrap(arg1.negotiation_body.MyOffer, "OfferPane"):start(tbl_5)
	local tbl_19 = {
		num_condensed_slots = 4;
		num_slots = 18;
		should_tween_mobile_layout = true;
		mobile_layout_properties = tbl_32_upvr;
		can_add_and_remove_items = false;
	}
	tbl_19.app = arg1
	tbl_19.optional_xbox_tablet_parent_override = arg1.instance.Frame
	tbl_19.force_display_post_trade_values = true
	arg1.partner_negotiation_offer_pane = arg1.UIManager.wrap(arg1.negotiation_body.PartnerOffer, "OfferPane"):start(tbl_19)
	local tbl_30 = {
		num_condensed_slots = 4;
		num_slots = 18;
		should_tween_mobile_layout = false;
		mobile_layout_properties = tbl_12_upvr;
		can_add_and_remove_items = false;
	}
	tbl_30.app = arg1
	tbl_30.optional_xbox_tablet_parent_override = arg1.instance.Frame
	tbl_30.force_display_post_trade_values = false
	arg1.my_confirmation_offer_pane = arg1.UIManager.wrap(arg1.confirmation_frame.MyOffer, "OfferPane"):start(tbl_30)
	local tbl_24 = {
		num_condensed_slots = 4;
		num_slots = 18;
		should_tween_mobile_layout = false;
		mobile_layout_properties = tbl_12_upvr;
		can_add_and_remove_items = false;
	}
	tbl_24.app = arg1
	tbl_24.optional_xbox_tablet_parent_override = arg1.instance.Frame
	tbl_24.force_display_post_trade_values = true
	arg1.partner_confirmation_offer_pane = arg1.UIManager.wrap(arg1.confirmation_frame.PartnerOffer, "OfferPane"):start(tbl_24)
	arg1.offer_panes = {arg1.my_negotiation_offer_pane, arg1.partner_negotiation_offer_pane, arg1.my_confirmation_offer_pane, arg1.partner_confirmation_offer_pane}
	arg1.my_negotiation_offer_pane:register_add_item_pressed_callback(function() -- Line 1985
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_add_item_to_my_offer()
	end)
	arg1.my_negotiation_offer_pane:register_remove_item_pressed_callback(function(arg1_36) -- Line 1990
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_remove_item_from_my_offer(arg1_36)
	end)
	local tbl_23 = {}
	local function mouse_button1_click() -- Line 1996
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		if not arg1:_get_local_trade_state() then
		else
			if arg1:_get_my_offer().negotiated then
				arg1:_on_unaccept_pressed()
				return
			end
			arg1:_on_accept_pressed()
		end
	end
	tbl_23.mouse_button1_click = mouse_button1_click
	arg1.negotiation_accept_button = arg1.UIManager.wrap(arg1.negotiation_body.Accept, "DepthButton"):start(tbl_23)
	local tbl_7 = {}
	local function mouse_button1_click() -- Line 2012
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_on_confirm_pressed()
	end
	tbl_7.mouse_button1_click = mouse_button1_click
	arg1.confirmation_accept_button = arg1.UIManager.wrap(arg1.confirmation_frame.Accept, "DepthButton"):start(tbl_7)
	local tbl_22 = {}
	local function mouse_button1_click() -- Line 2018
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_decline_trade()
	end
	tbl_22.mouse_button1_click = mouse_button1_click
	arg1.negotiation_decline_button = arg1.UIManager.wrap(arg1.negotiation_body.Decline, "DepthButton"):start(tbl_22)
	arg1.confirmation_decline_button = arg1.UIManager.wrap(arg1.confirmation_frame.Decline, "DepthButton"):start(tbl_22)
	local tbl_16 = {
		hover_render = function(arg1_37) -- Line 2026, Named "hover_render"
			--[[ Upvalues[1]:
				[1]: var5_result1_upvr_16 (copied, readonly)
			]]
			arg1_37.Back.ImageColor3 = var5_result1_upvr_16.lookup("medium_light")
			arg1_37.Front.ImageColor3 = Color3.fromRGB(255, 255, 255)
		end;
		up_render = function(arg1_38) -- Line 2030, Named "up_render"
			--[[ Upvalues[1]:
				[1]: var5_result1_upvr_16 (copied, readonly)
			]]
			arg1_38.Back.ImageColor3 = var5_result1_upvr_16.lookup("saturated")
			arg1_38.Front.ImageColor3 = Color3.fromRGB(255, 255, 255)
		end;
		down_render = function(arg1_39) -- Line 2034, Named "down_render"
			--[[ Upvalues[1]:
				[1]: var5_result1_upvr_16 (copied, readonly)
			]]
			arg1_39.Back.ImageColor3 = var5_result1_upvr_16.lookup("background_light")
			arg1_39.Front.ImageColor3 = Color3.fromRGB(255, 255, 255)
		end;
	}
	local function mouse_button1_click() -- Line 2038
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_toggle_chat_visibility()
	end
	tbl_16.mouse_button1_click = mouse_button1_click
	arg1.UIManager.wrap(arg1.negotiation_body.ChatToggle, "CustomButton"):start(tbl_16)
	local tbl = {}
	local function mouse_button1_click() -- Line 2044
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_toggle_chat_visibility(false)
	end
	tbl.mouse_button1_click = mouse_button1_click
	arg1.UIManager.wrap(arg1.negotiation_chat.Header.ExitButton, "DepthButton"):start(tbl)
	arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox.FocusLost:Connect(function(arg1_40) -- Line 2049
		--[[ Upvalues[3]:
			[1]: arg1 (readonly)
			[2]: var5_result1_upvr_17 (copied, readonly)
			[3]: RunService_upvr (copied, readonly)
		]]
		if arg1_40 then
			arg1:_send_chat_message_from_trade_chat()
			if var5_result1_upvr_17.get_platform() == var5_result1_upvr_17.platform.desktop then
				RunService_upvr.Heartbeat:Wait()
				arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox:CaptureFocus()
			end
		end
	end)
	arg1.UIManager.wrap(arg1.negotiation_chat.InputFrame.SubmitButton, "DepthButton"):start({
		mouse_button1_click = function() -- Line 2064, Named "mouse_button1_click"
			--[[ Upvalues[2]:
				[1]: arg1 (readonly)
				[2]: var5_result1_upvr_17 (copied, readonly)
			]]
			arg1:_send_chat_message_from_trade_chat()
			if var5_result1_upvr_17.get_platform() == var5_result1_upvr_17.platform.desktop then
				arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox:CaptureFocus()
			end
		end;
	})
	arg1:_listen_to_global_chat()
	arg1.speech_bubble.ClickToDismiss.MouseButton1Down:Connect(function() -- Line 2075
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_hide_speech_bubble()
	end)
	arg1.lock_countdown = load_upvr_result1_upvr_4.new()
	arg1.lock_countdown:on_tick(function() -- Line 2081
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_refresh_lock_related_ui()
	end)
	arg1.lock_countdown:on_stopped(function() -- Line 2085
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_refresh_lock_related_ui()
	end)
	load_upvr_result1_upvr_3.register_callback_plus_existing("trade", function(arg1_41, arg2, arg3) -- Line 2089
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		if arg2 == nil then
			arg1:_decline_trade(true)
		else
			arg1:_overwrite_local_trade_state(arg2)
			arg1.UIManager.set_app_visibility(arg1.ClassName, true)
			arg1:refresh_all()
			if arg1.spectating and arg3 == nil then
				arg1:_update_busy_indicators(arg2)
			end
		end
	end)
	var5_result1_upvr_8.get_event("TradeAPI/TradeRequestReceived").OnClientEvent:connect(function(arg1_42) -- Line 2106
		--[[ Upvalues[4]:
			[1]: var5_result1_upvr (copied, readonly)
			[2]: var5_result1_upvr_8 (copied, readonly)
			[3]: arg1 (readonly)
			[4]: var5_result1_upvr_5 (copied, readonly)
		]]
		-- KONSTANTWARNING: Variable analysis failed. Output will have some incorrect variable assignments
		-- KONSTANTERROR: [0] 1. Error Block 32 start (CF ANALYSIS FAILED)
		local var495
		if var5_result1_upvr.is_player_excluded(arg1_42) then
			var5_result1_upvr_8.get("TradeAPI/AcceptOrDeclineTradeRequest"):InvokeServer(arg1_42, false)
		else
			local any_expect_result1 = arg1:promise_get_verified_status(arg1_42):expect()
			var495 = arg1
			local tbl_20 = {}
			var495 = string.format("%s sent you a trade request", arg1_42.Name)
			tbl_20.text = var495
			var495 = "Decline"
			tbl_20.left = var495
			var495 = "Accept"
			tbl_20.right = var495
			if var5_result1_upvr.is_player_exclusion_candidate(arg1_42) then
				var495 = "Block"
			else
				var495 = nil
			end
			tbl_20.center = var495
			tbl_20.handle = "trade_request"
			tbl_20.dialog_type = any_expect_result1 and "HeaderDialog"
			if any_expect_result1 then
			end
			tbl_20.header = "Verified "..any_expect_result1:sub(1, 1):upper()..any_expect_result1:sub(2)
			if any_expect_result1 then
			end
			tbl_20.header_icon = var5_result1_upvr_5.get_icon_from_tag(any_expect_result1)
			local any_dialog_result1 = var495.UIManager.apps.DialogApp:dialog(tbl_20)
			if any_dialog_result1 ~= "Accept" then
				local _ = false
				-- KONSTANTWARNING: Skipped task `defvar` above
			else
			end
			if true then
				arg1:show_scam_warning()
				-- KONSTANTWARNING: GOTO [118] #90
			end
			if any_dialog_result1 == "Block" then
				var5_result1_upvr.confirm_and_exclude_player(arg1_42)
			else
				var5_result1_upvr.trade_was_declined(arg1_42)
			end
			-- KONSTANTERROR: [0] 1. Error Block 32 end (CF ANALYSIS FAILED)
			-- KONSTANTERROR: [118] 90. Error Block 20 start (CF ANALYSIS FAILED)
			arg1:check_and_warn_if_trading_restricted()
			-- KONSTANTERROR: Expression was reused, decompilation is incorrect
			var5_result1_upvr_8.get("TradeAPI/AcceptOrDeclineTradeRequest"):InvokeServer(arg1_42, true)
			-- KONSTANTERROR: [118] 90. Error Block 20 end (CF ANALYSIS FAILED)
		end
	end)
	arg1:_initialize_quick_chat()
	arg1:_initialize_spectate()
	task.spawn(function() -- Line 2142
		--[[ Upvalues[1]:
			[1]: arg1 (readonly)
		]]
		arg1:_initialize_typing_indicator()
	end)
	arg1.watch = var5_result1_upvr_18.quick_watch({
		selection_parent = arg1.instance.Frame;
		default_selection = function() -- Line 2148, Named "default_selection"
			--[[ Upvalues[1]:
				[1]: arg1 (readonly)
			]]
			local any__get_current_trade_stage_result1 = arg1:_get_current_trade_stage()
			if not any__get_current_trade_stage_result1 or any__get_current_trade_stage_result1 == "confirmation" then
				return arg1.confirmation_frame.Accept
			end
			if arg1.negotiation_chat.Visible then
				return arg1.negotiation_chat.InputFrame.TextboxGroup.TextBox
			end
			local any_get_add_item_button_if_exists_result1 = arg1.my_negotiation_offer_pane:get_add_item_button_if_exists()
			if any_get_add_item_button_if_exists_result1 then
				return any_get_add_item_button_if_exists_result1
			end
			return arg1.negotiation_body.Accept
		end;
		app_name = arg1.ClassName;
		exit_buttons = {arg1.negotiation_chat.Header.ExitButton};
		close_override = function() -- Line 2167, Named "close_override"
			--[[ Upvalues[1]:
				[1]: arg1 (readonly)
			]]
			if arg1:_get_current_trade_stage() == "negotiation" and arg1.negotiation_chat.Visible then
				arg1:_toggle_chat_visibility(false)
				return false
			end
			return true
		end;
	})
end
return var27
