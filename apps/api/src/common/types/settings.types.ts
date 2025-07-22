import { z } from 'zod';
import { settingsSchema } from '@api/src/constants/settings.constants';

export type Settings = z.infer<typeof settingsSchema>;
