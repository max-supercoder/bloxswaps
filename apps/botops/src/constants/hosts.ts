// Design thresholds — the bot service has no opinion on how hot a host may run
export const HOST_CPU_WARNING_PERCENT = 70;
export const HOST_CPU_DANGER_PERCENT = 85;

// Plan against the danger line rather than 100%. A host packed to its ceiling has nothing left for a
// load spike, and on these hosts a spike is a Roblox join: VRAM overcommit spills to system RAM over
// PCIe and the instance thrashes instead of joining.
export const HOST_VRAM_CEILING_PERCENT = 90;
export const HOST_MEMORY_CEILING_PERCENT = 90;
