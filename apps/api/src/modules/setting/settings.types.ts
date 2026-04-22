import { settingsSchema } from "@api/src/modules/setting/settings.constants";
import { z } from "zod";

export type Settings = z.infer<typeof settingsSchema>;
