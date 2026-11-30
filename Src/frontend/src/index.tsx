import { faCircleNodes, faHouse, faPuzzlePiece } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router';
import { Extension, ExtensionContext } from 'shared';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import type { Provider } from './sdk/capabilities';
import type { Registration } from './sdk/contract';
import type { Provided } from './sdk/parts';
import { CapabilityRegistry } from './capabilityRegistry';
import { Compatibility } from './Compatibility';
import { Catalog, Home } from './Ecosystem';
import { PartRegistry } from './partRegistry';

const base = '/tomaxikz-manager';
const flag = 'dedicated_admin_routes';
const title = 'Tomaxikz Manager';

class ExtensionCore extends Extension {
  private readonly parts = new PartRegistry();
  private readonly capabilities = new CapabilityRegistry(this.parts);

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

  public registerCapabilityV1(key: string, provider: Provider): boolean {
    return this.active() && this.capabilities.register(key, provider);
  }

  public getCapabilitiesV1(key: string): Provider[] {
    return this.capabilities.list(key);
  }

  private entries = new Map<string, Registration>();

  public cardConfigurationPage = () => <Link to={'/admin' + base}>Open Tomaxikz Manager</Link>;

  public registerSettingsV1(entry: Registration): boolean {
    if (typeof this.getIndexVariable(flag) !== 'boolean') return false;

    if (
      !entry.slug ||
      entry.slug === 'catalog' ||
      entry.slug === 'compatibility' ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug) ||
      (entry.dedicatedPath !== undefined && !/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.dedicatedPath)) ||
      !entry.name?.trim() ||
      !entry.permission?.trim() ||
      typeof entry.component !== 'function'
    ) {
      throw new Error('Invalid Extension Core registration');
    }
    if (this.entries.has(entry.slug)) throw new Error('Duplicate Extension Core route: ' + entry.slug);
    this.entries.set(entry.slug, entry);
    return true;
  }

  public initialize(ctx: ExtensionContext) {
    const enabled = this.getIndexVariable<boolean>(flag);
    if (typeof enabled !== 'boolean') return;
    const entries = () => [...this.entries.values()].sort((a, b) => a.name.localeCompare(b.name));
    const parts = this.parts;

    function Manager() {
      return (
        <AdminContentContainer title={title}>
          <SubNavigation
            baseUrl={'/admin' + base}
            items={[
              {
                name: 'Home',
                path: '/',
                icon: faHouse,
                element: <Home entries={entries()} enabled={enabled === true} />,
              },
              {
                name: 'Compatibility',
                path: '/compatibility',
                icon: faCircleNodes,
                element: <Compatibility entries={entries()} parts={parts} />,
              },
              { name: 'Catalog', path: '/catalog', icon: faPuzzlePiece, element: <Catalog /> },
              ...entries().map(({ slug, name, component: Page, permission, icon }) => ({
                name,
                path: '/' + slug,
                icon: icon ?? faPuzzlePiece,
                permission,
                element: <Page />,
              })),
            ]}
          />
        </AdminContentContainer>
      );
    }

    const routes = ctx.extensionRegistry.routes;
    routes.addAdminRoute({ path: base + '/*', name: title, icon: faPuzzlePiece, category: 'system', element: Manager });
    if (enabled) {
      // The panel collects routes after all extensions finish initializing.
      routes.addAdminRouteInterceptor((items) => {
        for (const { slug, name, component: Page, permission, icon, dedicatedPath } of entries()) {
          const path = dedicatedPath ?? '/tomaxikz/' + slug;
          if (items.some((item) => item.path.replace(/\/\*$/, '') === path)) continue;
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
