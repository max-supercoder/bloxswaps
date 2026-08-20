import type { Bot } from "@bloxswaps/database";
import type {
  BotWiring,
  DeleteRequest,
  EmulatorInventory,
  HostMetrics,
  ProvisionJob,
  ProvisionJobHandle,
  ProvisionRequest,
  RenameRequest,
} from "@botops/src/types/emulator";
import { api, handleError } from "./instance";

// Every call here is an SSH round trip to a Windows host. It sits above the route's own 150s gateway
// budget on purpose: give up first and a provision that actually started loses the only copy of its
// job id, leaving a 15-minute job running on the host with nothing able to poll it.
const HOST_REQUEST_TIMEOUT_MS = 180_000;

const inventory = async (ip: Bot["ip"]) => {
  try {
    const { data } = await api.get<ApiResponse<EmulatorInventory>>(
      "/emulators",
      { params: { ip }, timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, `Failed to read the emulators on ${ip}`);
  }
};

const metrics = async (ip: Bot["ip"]) => {
  try {
    const { data } = await api.get<ApiResponse<HostMetrics>>(
      "/emulators/metrics",
      { params: { ip }, timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, `Failed to read host metrics for ${ip}`);
  }
};

// Returns as soon as the host has taken the job — provisioning itself runs for minutes
const provision = async (request: ProvisionRequest) => {
  try {
    const { data } = await api.post<ApiResponse<ProvisionJobHandle>>(
      "/emulators/provision",
      request,
      { timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to start provisioning");
  }
};

const rename = async (request: RenameRequest) => {
  try {
    const { data } = await api.post<ApiResponse<ProvisionJobHandle>>(
      "/emulators/rename",
      request,
      { timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to start the rename");
  }
};

// Named remove because `delete` is a reserved word — the object below is built from these bindings
const remove = async (request: DeleteRequest) => {
  try {
    const { data } = await api.post<ApiResponse<ProvisionJobHandle>>(
      "/emulators/delete",
      request,
      { timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to start the delete");
  }
};

const job = async (ip: Bot["ip"], jobId: ProvisionJob["jobId"]) => {
  try {
    const { data } = await api.get<ApiResponse<ProvisionJob>>(
      `/emulators/jobs/${encodeURIComponent(jobId)}`,
      { params: { ip }, timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, `Failed to read job ${jobId}`);
  }
};

// The write lands first and the probe follows, so this resolves even when adb never answers
const wire = async (
  botId: Bot["id"],
  ip: BotWiring["ip"],
  adbPort: BotWiring["adbPort"],
) => {
  try {
    const { data } = await api.patch<ApiResponse<BotWiring>>(
      `/bots/${encodeURIComponent(botId)}/wiring`,
      { adbPort, ip },
      { timeout: HOST_REQUEST_TIMEOUT_MS },
    );
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to rewire the bot");
  }
};

// Named unwire because the route is a DELETE on the same wiring resource, not a separate one
const unwire = async (botId: Bot["id"]) => {
  try {
    const { data } = await api.delete<
      ApiResponse<Pick<Bot, "id" | "ip" | "adbPort">>
    >(`/bots/${encodeURIComponent(botId)}/wiring`);
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to unwire the bot");
  }
};

export const emulators = {
  inventory,
  unwire,
  job,
  metrics,
  provision,
  remove,
  rename,
  wire,
};
