// Replace the owner and repository slugs with the published GitHub locations.
const owner = 'PLACEHOLDER_OWNER';
export const feedUrl = 'https://raw.githubusercontent.com/' + owner + '/extension-core/main/releases.json';

const entries = [
  [
    'extensioncore',
    'Extension Core',
    'extension-core',
    'Shared admin settings, extension health and release checks.',
    'settings.update to change navigation',
  ],
  [
    'playermanager',
    'Player Manager',
    'player-manager',
    'Manage players on supported game servers.',
    'extensions.manage and servers.read',
  ],
  [
    'configeditor',
    'Config Editor',
    'config-editor',
    'Edit supported server configuration files.',
    'files.read and files.read-content for the server editor',
  ],
  [
    'sylas',
    'Sylas Theme',
    'sylas-theme',
    'Customize panel appearance and theme settings.',
    'settings.read and settings.update',
  ],
  [
    'serverimporter',
    'Server Importer',
    'server-importer',
    'Configure server imports and review usage.',
    'extensions.manage',
  ],
  [
    'filetools',
    'File Tools',
    'file-tools',
    'Configure file-manager tools and icons.',
    'settings.read and settings.update',
  ],
  [
    'subwaysurfersmeme',
    'Subway Surfers',
    'subway-surfers',
    'Configure the gameplay overlay.',
    'extensions.manage to save',
  ],
  ['aiassistant', 'AI Assistant', 'ai-assistant', 'Configure the assistant for server users.', 'ai-assistant.manage'],
  [
    'plugininstaller',
    'Plugin Manager',
    'plugin-manager',
    'Configure the server plugin installer.',
    'extensions.manage',
  ],
];

export const catalog = entries.map(([id, name, slug, description, permissions]) => ({
  id: 'dev.tomaxikz.' + id,
  name,
  slug,
  description,
  permissions,
  source: 'https://github.com/' + owner + '/' + slug,
}));
