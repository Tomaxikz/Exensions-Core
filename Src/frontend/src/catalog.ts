import { gt, satisfies, valid, validRange } from 'semver';
import { z } from 'zod';
import type { AdminExtensionList } from '@/api/admin/extensions/getAdminExtensions.ts';
import type { ExtensionStatus } from '@/api/admin/extensions/manage/getExtensionStatus.ts';
import { CORE, type Registration } from './sdk/contract.ts';
import { health } from './sdk/inventory.ts';

export const feedUrl = 'https://raw.githubusercontent.com/Tomaxikz/Exensions-Core/main/releases.json';

export const catalog = [
  {
    id: 'dev.tomaxikz.extensioncore',
    name: 'Extension Core',
    slug: 'extension-core',
    description: 'Shared admin settings, extension health and release checks.',
    permissions: 'settings.update to change navigation',
    source: 'https://github.com/Tomaxikz/Exensions-Core',
  },
  {
    id: 'dev.tomaxikz.playermanager',
    name: 'Player Manager',
    slug: 'player-manager',
    description: 'Manage players on supported game servers.',
    permissions: 'extensions.manage and servers.read',
  },
  {
    id: 'dev.tomaxikz.configeditor',
    name: 'Config Editor',
    slug: 'config-editor',
    description: 'Edit supported server configuration files.',
    permissions: 'files.read and files.read-content for the server editor',
  },
  {
    id: 'dev.tomaxikz.sylas',
    name: 'Sylas Theme',
    slug: 'sylas-theme',
    description: 'Customize panel appearance and theme settings.',
    permissions: 'settings.read and settings.update',
  },
  {
    id: 'dev.tomaxikz.serverimporter',
    name: 'Server Importer',
    slug: 'server-importer',
    description: 'Configure server imports and review usage.',
    permissions: 'extensions.manage',
  },
  {
    id: 'dev.tomaxikz.filetools',
    name: 'File Tools',
    slug: 'file-tools',
    description: 'Configure file-manager tools and icons.',
    permissions: 'settings.read and settings.update',
  },
  {
    id: 'dev.tomaxikz.subwaysurfersmeme',
    name: 'Subway Surfers',
    slug: 'subway-surfers',
    description: 'Configure the gameplay overlay.',
    permissions: 'extensions.manage to save',
    source: 'https://github.com/Tomaxikz/SubwaySurfers-calagopus-extension',
  },
  {
    id: 'dev.tomaxikz.aiassistant',
    name: 'AI Assistant',
    slug: 'ai-assistant',
    description: 'Configure the assistant for server users.',
    permissions: 'ai-assistant.manage',
  },
  {
    id: 'dev.tomaxikz.plugininstaller',
    name: 'Plugin Manager',
    slug: 'plugin-manager',
    description: 'Configure the server plugin installer.',
    permissions: 'extensions.manage',
  },
];

const range = z
  .string()
  .min(1)
  .refine((value) => validRange(value) !== null);

const version = z.string().refine((value) => valid(value) !== null);

const release = z.object({
  version,
  panel: range,
  core: range,
  changelog: z.string().min(1),
  url: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://')),
});
type Release = z.infer<typeof release>;

export const feedSchema = z.object({ packages: z.record(z.string(), z.array(release)) });

function newestCompatibleRelease(releases: Release[] | undefined, installed?: string, panel?: string, core?: string) {
  if (!releases?.length || !installed || !panel || !core) {
    return undefined;
  }
  if (!valid(installed) || !valid(panel) || !valid(core)) {
    return undefined;
  }

  let newest: Release | undefined;
  for (const candidate of releases) {
    if (!gt(candidate.version, newest?.version ?? installed)) {
      continue;
    }
    if (!satisfies(panel, candidate.panel) || !satisfies(core, candidate.core)) {
      continue;
    }

    newest = candidate;
  }

  return newest;
}

export function managerInventory(
  registrations: Registration[],
  inventory?: AdminExtensionList,
  status?: ExtensionStatus,
  releases?: Record<string, Release[]>,
) {
  const installed = inventory?.extensions ?? [];
  const pending = status?.pendingExtensions ?? [];
  const ids = new Set<string>();

  if (inventory) {
    for (const extension of installed) {
      ids.add(extension.packageName);
    }

    for (const extension of pending) {
      ids.add(extension.packageName);
    }
  } else {
    ids.add(CORE);
    for (const entry of registrations) {
      const id = entry.packageName ?? catalog.find((item) => item.slug === entry.slug)?.id;
      if (id) {
        ids.add(id);
      }
    }
  }

  const coreVersion = installed.find((extension) => extension.packageName === CORE)?.version;
  const items = [];
  for (const id of ids) {
    const catalogEntry = catalog.find((item) => item.id === id);
    const registration = registrations.find((entry) => {
      if (entry.packageName) {
        return entry.packageName === id;
      }

      return entry.slug === catalogEntry?.slug;
    });

    const isTomaxikzPackage = id.startsWith('dev.tomaxikz.') || id.startsWith('com.tomaxikz.');
    if (!catalogEntry && !registration && !isTomaxikzPackage) {
      continue;
    }

    const extension = installed.find((extension) => extension.packageName === id);
    let update: Release | undefined;

    // Core has its own release check.
    if (id !== CORE) {
      update = newestCompatibleRelease(releases?.[id], extension?.version, status?.runningPanelVersion, coreVersion);
    }

    items.push({
      id,
      name: catalogEntry?.name ?? registration?.name ?? extension?.metadataToml.name ?? id,
      extension,
      pending: pending.find((extension) => extension.packageName === id),
      state: inventory ? health(id, inventory, status, id === CORE || !!registration) : '',
      update,
    });
  }

  items.sort((a, b) => {
    if (a.id === b.id) {
      return 0;
    }
    if (a.id === CORE) {
      return -1;
    }
    if (b.id === CORE) {
      return 1;
    }

    return a.name.localeCompare(b.name);
  });

  return { items, coreVersion };
}
