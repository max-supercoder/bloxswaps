--!strict

-- Closure functions
export type CheckCallerFunction = () -> boolean
export type CloneFunctionFunction = <T>(func: T) -> T
export type GetCallingScriptFunction = () -> LuaSourceContainer?
export type GetScriptClosureFunction = (script: LuaSourceContainer) -> (...any) -> ...any
export type GetScriptFunctionFunction = (script: LuaSourceContainer) -> (...any) -> ...any
export type IsLClosureFunction = (func: (...any) -> ...any) -> boolean
export type IsExecutorClosureFunction = (func: (...any) -> ...any) -> boolean
export type CheckClosureFunction = (func: (...any) -> ...any) -> boolean
export type IsOurClosureFunction = (func: (...any) -> ...any) -> boolean
export type LoadStringFunction = (source: string, chunkname: string?) -> ((...any) -> ...any, string?)
export type NewCClosureFunction = <T>(func: T) -> T

-- Debug functions
export type DebugInfo = {
	source: string,
	short_src: string,
	func: (...any) -> ...any,
	what: string,
	currentline: number,
	name: string,
	nups: number,
	numparams: number,
	is_vararg: number,
}

export type DebugGetInfoFunction = (func: (...any) -> ...any | number) -> DebugInfo
export type DebugGetProtoFunction = (
	func: (...any) -> ...any,
	index: number,
	activated: boolean?
) -> { (...any) -> ...any }
export type DebugGetProtosFunction = (func: (...any) -> ...any) -> { (...any) -> ...any }
export type DebugGetStackFunction = (level: number, index: number?) -> any
export type DebugGetUpValueFunction = (func: (...any) -> ...any | number, index: number) -> any
export type DebugGetUpValuesFunction = (func: (...any) -> ...any | number) -> { any }
export type DebugSetUpValueFunction = (func: (...any) -> ...any | number, index: number, value: any) -> any

-- Instance functions
export type ConnectionInfo = {
	Enabled: boolean,
	ForeignState: boolean,
	LuaConnection: boolean,
	Function: (...any) -> ...any,
	Thread: thread,
	Fire: (...any) -> (),
	Defer: (...any) -> (),
	Disconnect: () -> (),
	Disable: () -> (),
	Enable: () -> (),
}

export type GetConnectionsFunction = (signal: RBXScriptSignal) -> { ConnectionInfo }
export type FireSignalFunction = (signal: RBXScriptSignal, ...any) -> ()
export type GetNameCallMethodFunction = () -> string?
export type IsReadOnlyFunction = (table: { [any]: any }) -> boolean
export type SetReadOnlyFunction = (table: { [any]: any }, readonly: boolean) -> { [any]: any }

-- Script functions
export type GetGCFunction = (includeTables: boolean?) -> { (...any) -> ...any | userdata | { [any]: any } }
export type GetGEnvFunction = () -> { [string]: any }
export type GetLoadedModulesFunction = (excludeCore: boolean?) -> { ModuleScript }
export type GetREnvFunction = () -> { [string]: any }
export type GetRunningScriptsFunction = () -> { LocalScript | ModuleScript }
export type GetScriptByteCodeFunction = (script: LocalScript | ModuleScript) -> string
export type DumpStringFunction = (script: LocalScript | ModuleScript) -> string
export type GetScriptHashFunction = (script: LocalScript | ModuleScript) -> string
export type GetScriptsFunction = () -> { LocalScript | ModuleScript }
export type GetSEnvFunction = (script: LocalScript | ModuleScript) -> { [string]: any }

-- Miscellaneous functions
export type IdentifyExecutorFunction = () -> (string, string)
export type GetExecutorNameFunction = () -> (string, string)
export type LZ4CompressFunction = (data: string) -> string
export type LZ4DecompressFunction = (data: string, length: number) -> string

-- Drawing types
export type DrawingFonts = {
	UI: number,
	System: number,
	Plex: number,
	Monospace: number,
}

export type BaseDrawing = {
	Visible: boolean,
	ZIndex: number,
	Transparency: number,
	Color: Color3,
	Remove: (self: BaseDrawing) -> (),
	Destroy: (self: BaseDrawing) -> (),
}

export type Line = BaseDrawing & {
	Thickness: number,
	From: Vector2,
	To: Vector2,
}

export type Text = BaseDrawing & {
	Text: string,
	Size: number,
	Center: boolean,
	Outline: boolean,
	OutlineColor: Color3,
	Position: Vector2,
	TextBounds: Vector2,
	Font: number,
}

export type Image = BaseDrawing & {
	Data: string,
	Size: Vector2,
	Position: Vector2,
}

export type Circle = BaseDrawing & {
	Thickness: number,
	NumSides: number,
	Radius: number,
	Filled: boolean,
	Position: Vector2,
}

export type Square = BaseDrawing & {
	Thickness: number,
	Size: Vector2,
	Position: Vector2,
	Filled: boolean,
}

export type Quad = BaseDrawing & {
	Thickness: number,
	PointA: Vector2,
	PointB: Vector2,
	PointC: Vector2,
	PointD: Vector2,
	Filled: boolean,
}

export type Triangle = BaseDrawing & {
	Thickness: number,
	PointA: Vector2,
	PointB: Vector2,
	PointC: Vector2,
	Filled: boolean,
}

export type DrawingObject = Line | Text | Image | Circle | Square | Quad | Triangle

export type DrawingNew = (
	drawingType: "Line"
) -> Line
	| (
		drawingType: "Text"
	) -> Text
		| (
			drawingType: "Image"
		) -> Image
			| (
				drawingType: "Circle"
			) -> Circle
				| (
					drawingType: "Square"
				) -> Square | (drawingType: "Quad") -> Quad | (drawingType: "Triangle") -> Triangle

export type DrawingClass = {
	new: DrawingNew,
	Fonts: DrawingFonts,
}

export type IsRenderObjFunction = (obj: any) -> boolean

-- WebSocket types
export type WebSocket = {
	OnMessage: RBXScriptSignal,
	OnClose: RBXScriptSignal,
	Close: (self: WebSocket) -> (),
	Send: (self: WebSocket, message: string) -> (),
}

export type WebSocketClass = {
	connect: (url: string) -> WebSocket,
}

return {}
