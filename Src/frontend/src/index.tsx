import { faPuzzlePiece } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router';
import { Extension, ExtensionContext } from 'shared';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import type { Provider } from './sdk/capabilities.ts';
import type { Registration } from './sdk/contract.ts';
import type { Provided } from './sdk/parts.tsx';
import { Manager, managerPath, managerTitle } from './components/Manager.tsx';
import { PartRegistry } from './partRegistry.ts';

const flag = 'dedicated_admin_routes';

function adminPathKey(path: string) {
  const base = path.replace(/\/\*$/, '').replace(/^\/+|\/+$/g, '');

  return '/' + base.toLowerCase();
}

function validSettingsEntry(entry: Registration) {
  if (!entry.slug || entry.slug === 'catalog' || entry.slug === 'compatibility') {
    return false;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)) {
    return false;
  }
  if (entry.dedicatedPath !== undefined && !/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.dedicatedPath)) {
    return false;
  }

  if (!entry.name?.trim() || !entry.permission?.trim()) {
    return false;
  }

  return typeof entry.component === 'function';
}

class ExtensionCore extends Extension {
  private readonly entries = new Map<string, Registration>();
  private readonly parts = new PartRegistry();

  private active(): boolean {
    return typeof this.getIndexVariable(flag) === 'boolean';
  }

  public providePartV2(key: string, title: string, provider: Provided<unknown>): boolean {
    return this.active() && this.parts.provide(key, title, provider);
  }

  public getPartsV2(key: string): Provided<unknown>[] {
    return this.parts.list(key);
  }

  public usePartV2(key: string, title: string, user: string): boolean {
    return this.active() && this.parts.use(key, title, user);
  }

  public subscribePartsV2(listener: () => void): () => void {
    return this.parts.subscribe(listener);
  }

  public partsVersionV2(): number {
    return this.parts.currentVersion();
  }

  public registerCapabilityV1(key: string, provider: Provider & { label?: unknown }): boolean {
    if (!this.active()) {
      return false;
    }

    return this.parts.provide(key, undefined, {
      id: provider?.id,
      label: typeof provider?.label === 'string' ? provider.label : provider?.id,
      value: provider,
    });
  }

  public getCapabilitiesV1(key: string): Provider[] {
    return this.parts.list(key).map(({ value }) => value as Provider);
  }

  public cardConfigurationPage = () => <Link to={'/admin' + managerPath}>Open Tomaxikz Manager</Link>;

  public registerSettingsV1(entry: Registration): boolean {
    if (!this.active()) {
      return false;
    }

    if (!validSettingsEntry(entry)) {
      throw new Error('Invalid Extension Core registration');
    }
    if (this.entries.has(entry.slug)) {
      throw new Error('Duplicate Extension Core route: ' + entry.slug);
    }

    this.entries.set(entry.slug, entry);

    return true;
  }

  public initialize(ctx: ExtensionContext) {
    const enabled = this.getIndexVariable<boolean>(flag);
    if (typeof enabled !== 'boolean') {
      return;
    }

    const entries = () => [...this.entries.values()].sort((a, b) => a.name.localeCompare(b.name));

    const routes = ctx.extensionRegistry.routes;
    routes.addAdminRoute({
      path: managerPath + '/*',
      name: managerTitle,
      icon: faPuzzlePiece,
      category: 'system',
      element: () => <Manager entries={entries()} enabled={enabled} parts={this.parts} />,
    });
    if (enabled) {
      // The panel collects routes after all extensions finish initializing.
      routes.addAdminRouteInterceptor((items) => {
        const existing = new Set(items.map(({ path }) => adminPathKey(path)));
        for (const { slug, name, component: Page, permission, icon, dedicatedPath } of entries()) {
          const path = dedicatedPath ?? '/tomaxikz/' + slug;
          if (existing.has(path)) {
            continue;
          }

          existing.add(path);
          items.push({
            path,
            name,
            permission,
            icon: icon ?? faPuzzlePiece,
            category: 'system',
            element: () => (
              <AdminContentContainer title={name}>
                <Page />
              </AdminContentContainer>
            ),
          });
        }
      });
    }
  }
}

export default new ExtensionCore();
