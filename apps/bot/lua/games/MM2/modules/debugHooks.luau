--!strict
-- Debug Hooks Module
-- Hooks print/warn/error and task.spawn to forward logs to the bot API via WebSocket.
-- Also captures uncaught errors via ScriptContext.Error.
-- Only activates when getgenv().devMode is set.

local isSending = false

local function serializeTable(tbl: any, seen: { [any]: boolean }?, indent: number?): string
	local _seen = seen or {}
	local _indent = indent or 0

	if _seen[tbl] then return "[Circular]" end
	_seen[tbl] = true

	local lines = {}
	local indentStr = string.rep("  ", _indent)

	for k, v in pairs(tbl) do
		local keyStr
		if type(k) == "string" and k:match("^[%w_]+$") then
			keyStr = k
		else
			keyStr = string.format("[%q]", tostring(k))
		end

		local valueStr
		if type(v) == "table" then
			valueStr = serializeTable(v, _seen, _indent + 1)
		elseif type(v) == "string" then
			valueStr = string.format("%q", v)
		else
			valueStr = tostring(v)
		end

		table.insert(lines, indentStr .. keyStr .. " = " .. valueStr)
	end

	return "{\n" .. table.concat(lines, ",\n") .. "\n" .. string.rep("  ", (_indent :: number) - 1) .. "}"
end

local function formatArg(arg: any, seen: { [any]: boolean }?): string
	local _seen = seen or {}
	local argType = typeof(arg)

	if argType == "table" then
		if _seen[arg] then return "[Circular]" end
		return serializeTable(arg, _seen)
	elseif argType == "Instance" then
		return arg.Name
	elseif argType == "CFrame" then
		return tostring(arg):gsub("^CFrame: ", "")
	elseif argType == "Vector3" then
		return tostring(arg):gsub("^Vector3: ", "")
	elseif argType == "Vector2" then
		return tostring(arg):gsub("^Vector2: ", "")
	elseif argType == "UDim2" then
		return tostring(arg):gsub("^UDim2: ", "")
	elseif argType == "BrickColor" then
		return arg.Name
	elseif argType == "Color3" then
		return string.format("%.3f, %.3f, %.3f", arg.R, arg.G, arg.B)
	elseif argType == "function" then
		local s = tostring(arg):match("function: (.+)")
		return "function: " .. (s or "?")
	elseif argType == "userdata" and tostring(arg):match("WebSocket") then
		local s = tostring(arg):match("0x(.+)")
		return "websocket: 0x" .. (s or "?")
	else
		return tostring(arg)
	end
end

local function formatArgs(...: any): { string }
	local n = select("#", ...)
	local result = table.create(n)
	for i = 1, n do
		result[i] = formatArg(select(i, ...))
	end
	return result
end

local function sendLog(args: { string }, logType: string)
	if isSending then return end
	if not getgenv().WebSocketModule then return end
	isSending = true
	pcall(getgenv().WebSocketModule.sendWSMessage, "debug_log", {
		level = logType,
		args = args,
	})
	isSending = false
end

local function installHooks()
	if not getgenv().devMode then return end
	if not hookfunction or not clonefunction then return end

	-- Save originals via clonefunction
	if not getgenv().originalPrint then
		getgenv().originalPrint = clonefunction(print)
	end
	if not getgenv().originalWarn then
		getgenv().originalWarn = clonefunction(warn)
	end
	if not getgenv().originalSpawn then
		getgenv().originalSpawn = clonefunction(task.spawn)
	end

	-- Hook print
	hookfunction(print, function(...: any)
		sendLog(formatArgs(...), "print")
		return getgenv().originalPrint(...)
	end)

	-- Hook warn
	hookfunction(warn, function(...: any)
		sendLog(formatArgs(...), "warn")
		return getgenv().originalWarn(...)
	end)

	-- Hook task.spawn to catch errors with tracebacks
	hookfunction(task.spawn, function(f: any, ...: any)
		if type(f) == "function" then
			return getgenv().originalSpawn(function(...: any)
				local success, result = xpcall(f, function(e)
					sendLog({
						formatArg({ error = tostring(e), traceback = debug.traceback(e, 2) }),
					}, "error")
					return e
				end, ...)
				if not success then error(result) end
				return result
			end, ...)
		end
		return getgenv().originalSpawn(f, ...)
	end)

	-- Catch uncaught script errors
	game:GetService("ScriptContext").Error:Connect(function(err)
		sendLog({
			formatArg({ error = tostring(err), traceback = debug.traceback(err, 2) }),
		}, "error")
	end)

	print("[DEBUG] Debug hooks installed")
end

getgenv().DebugHooksModule = {
	installHooks = installHooks,
}
