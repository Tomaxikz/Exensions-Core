import type { ComponentType } from 'react';
import type { ExtensionContext } from 'shared';
import type { IconLike } from '@/elements/data-display/Icon.tsx';

export const CORE = 'dev.tomaxikz.extensioncore';
export const CORE_ASSET =
  'https://github.com/PLACEHOLDER_OWNER/extension-core/releases/latest/download/dev_tomaxikz_extensioncore.c7s.zip';

export function published(url: string) {
  return url.startsWith('https://') && !url.includes('PLACEHOLDER');
}

export interface Registration {
  name: string;
  slug: string;
  permission: string;
  component: ComponentType;
  packageName?: string;
  icon?: IconLike;
  dedicatedPath?: string;
}

export function registerSettings(ctx: ExtensionContext, entry: Registration) {
  const core = ctx.extensions.find((ext) => ext.packageName === CORE) as
    | { registerSettingsV1?: (entry: Registration) => boolean }
    | undefined;
  return core?.registerSettingsV1?.(entry) === true;
}
