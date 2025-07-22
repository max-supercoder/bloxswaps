import { CONFIG_DEFAULTS } from '@api/src/constants/config.constants';

export type ConfigKey = keyof typeof CONFIG_DEFAULTS;

export const isConfigKey = (key: string): key is ConfigKey => key in CONFIG_DEFAULTS;
