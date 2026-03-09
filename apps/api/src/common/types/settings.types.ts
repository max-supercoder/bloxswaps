import { settingsSchema } from "@api/src/constants/settings.constants";
import { z } from "zod";

export type Settings = z.infer<typeof settingsSchema>;
