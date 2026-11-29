# Extension Core

Extension Core adds Tomaxikz Manager to the Calagopus admin sidebar. Open the manager to configure an installed extension using its named tab. Home contains the panel-wide **Create dedicated admin routes for extensions** switch. It defaults to off. Saving requires the panel's settings.update permission and reloads the admin page so the sidebar picks up the new routes.

## Installation and packaging

Target panel version 1.3.x (metadata also permits compatible 1.x updates). Upload the release asset `dev_tomaxikz_extensioncore.c7s.zip` under Admin → Extensions and complete the panel's rebuild and restart flow. To create the asset from the repository root, run:

```sh
stage=$(mktemp -d)
mkdir -p "$stage/backend" "$stage/frontend"
cp Src/Metadata.toml "$stage/"
cp -r Src/Cargo.toml Src/src "$stage/backend/"
cp -r Src/frontend/package.json Src/frontend/src "$stage/frontend/"
(cd "$stage" && zip -qr extension.c7s.zip Metadata.toml backend frontend)
mv "$stage/extension.c7s.zip" Exported/dev_tomaxikz_extensioncore.c7s.zip
rm -r "$stage"
```

## Register an extension

In your frontend extension's initialize method, locate the Core instance by package name. Calagopus populates the instances before initialization, so this works in either initialization order. Use the settings component itself and the permission that governs access to it. Its backend endpoints must continue checking permissions. Pass a function component, or a function wrapping a lazy settings component.

```tsx
type CoreV1 = Extension & {
  registerSettingsV1(entry: {
    slug: string;
    name: string;
    component: React.ComponentType;
    permission: string;
    icon?: IconLike;
    dedicatedPath?: string;
  }): boolean;
};

const core = ctx.extensions.find((ext) => ext.packageName === 'dev.tomaxikz.extensioncore') as Partial<CoreV1> | undefined;
const registered = core?.registerSettingsV1?.({
  slug: 'player-manager',
  name: 'Player Manager',
  component: PlayerManagerSettings,
  dedicatedPath: '/player-manager',
  permission: 'extensions.*', // Use the permission on the existing settings route.
}) === true;
```

Import Extension from shared. IconLike is the panel type from @/elements/data-display/Icon.tsx. Register once per initialization with a unique lowercase kebab-case slug. The manager tab is available at `/admin/tomaxikz-manager/<slug>`. With dedicated routes enabled the same component also appears at `/admin/tomaxikz/<slug>`. An optional dedicatedPath preserves an existing single-segment admin URL. Core owns both registrations. Expose settings through cardConfigurationPage. Only Core registers dedicated settings routes when the administrator enables them. Keep any unrelated routes.

If registration is unavailable, use the extension card’s Configure action. Check the panel's installed extension list before offering installation. For an absent Core, show a missing-Core notice and an admin install button using the published GitHub release asset and Calagopus extension-management flow. For a disabled Core, pending rebuild, or incompatible version, show the corresponding action. Use the latest-release download URL in the shared SDK for every install.

## Shared installer and starter

Copy `Src/frontend/src/sdk/` into the consuming extension's frontend source and import `registerSettings` and `CoreNotice` from that local copy. Add js-sha256 0.11.1 to the consuming frontend dependencies for checksum verification on HTTP LAN panels. The helper runs even on panels without Core. The complete example in `Src/starter/index.tsx` shows the extension card, permission check and registration. Pass the backend package name for health reporting. When registration returns false, mount CoreNotice above your existing settings. Pass the consuming extension's dotted package name to CoreNotice. Bundle Src/src/core_archive.rs as a backend module and call core_archive::mount(builder, &state) in initialize_router. The module uses shared, serde, utoipa, utoipa-axum, axum, sha2 and hex workspace dependencies.

On a panel with web extension management, **Install Extension Core and rebuild** requests the latest stable Core ZIP from this authenticated panel route. The backend downloads from the fixed GitHub repository and checks the published size and SHA-256 digest. The browser submits the returned ZIP to the panel’s extension upload endpoint, prompts for any required license acceptance, and requests a normal rebuild after successful upload. Panel extensions shows the build status.

## Updating Core

Open Tomaxikz Manager → Home to see the installed version and check the latest stable GitHub release. Administrators with extension-management permissions can upload a newer release and start its rebuild from Home. Follow progress in panel extensions. The panel verifies the downloaded archive against the SHA-256 digest on the release asset. Consumer settings can mount `<CoreUpdates />` for an update notice that links to Home.

## Publishing release information

The SDK uses the latest published Core archive at https://github.com/Tomaxikz/Exensions-Core/releases/latest/download/dev_tomaxikz_extensioncore.c7s.zip. Configure the remaining catalog repository URLs in catalog.ts before publishing the catalog. Republish consumers with the updated SDK. The placeholders suppress external requests until configured. The installer expects the packaged release ZIP. If a browser cannot fetch the GitHub asset, its download link supports the panel's manual upload workflow.

Publish releases.json at the configured feed URL. The manager checks it when Home opens and hourly while visible, and Refresh checks immediately. For each package, append entries like this:

```json
{
  "version": "0.2.0",
  "panel": "^1.3.0",
  "core": ">=0.1.0",
  "changelog": "Describe the changes in this release.",
  "url": "https://github.com/PLACEHOLDER_OWNER/extension-core/releases/tag/v0.2.0"
}
```

Core selects the newest upgrade compatible with both running versions. For Core itself the core range describes versions eligible to upgrade. Keep the feed empty until a release exists.

To run the contract suite in the Calagopus frontend workspace, place this source tree under that workspace (or install tsx, semver and zod locally), then run `tsx --test Src/tests/contract.test.ts` from the repository root.

## Extending another extension

A host extension can publish a versioned capability describing the providers it can embed. Extension Core stores providers under the capability's string key, so separate bundled SDK copies interoperate and third-party capabilities can use their own namespace. Core 0.1.3 introduces this API.

For file editors, import `FILE_EDITOR_CAPABILITY`, `registerCapability` and `getCapabilities` from the bundled `sdk/capabilities.ts`. During initialization, register a provider using your package name as its ID:

```tsx
registerCapability(ctx, FILE_EDITOR_CAPABILITY, {
  id: this.packageName,
  label: 'Config Editor',
  matches: path => /\.ini$/i.test(path),
  component: EmbeddedIniEditor,
});
```

The component receives the panel's FileEditorStringContentProps. Respect the host's read-only state, current content, file path and dirty tracking. The host looks up providers when presenting its open actions so that providers initialized later are visible. A missing or older Core yields an empty list. Registration returns false if another provider already owns the same ID under that key.

To define another integration, export a `Capability<YourProvider>` with a stable key such as `your.package.name/feature/v1` and an `accepts` type guard describing the required fields. Consumers call `getCapabilities(ctx, capability)`; providers call `registerCapability(ctx, capability, provider)`. Both extensions keep their existing permission checks.
