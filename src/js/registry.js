// Every desktop app, by id.
import { CORE_APPS } from './apps.js';
import { EXTRA_APPS } from './apps-extra.js';
import { SETTINGS_APP } from './settings-app.js';
import { STATS_APPS } from './apps-stats.js';
import { SORTER_APPS } from './apps-sorter.js';

export const APP_IMPLS = { ...CORE_APPS, ...EXTRA_APPS, ...SETTINGS_APP, ...STATS_APPS, ...SORTER_APPS };
