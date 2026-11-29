import { faHouse, faPuzzlePiece } from '@fortawesome/free-solid-svg-icons';
import { Switch } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router';
import { Extension, ExtensionContext } from 'shared';
import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import type { Registration } from './sdk/contract';
import { Catalog, Health } from './Ecosystem';
import { CoreUpdates } from './sdk/CoreUpdates';

import { CapabilityRegistry } from './capabilityRegistry';
import type { Provider } from './sdk/capabilities';

const base = '/tomaxikz-manager';
const flag = 'dedicated_admin_routes';
const title = 'Tomaxikz Manager';

function ManagerHome({ enabled }: { enabled: boolean }) {
  const canUpdate = useAdminCan('settings.update');
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  async function save(value: boolean) {
    setSaving(true);
    try {
      await axiosInstance.put('/api/admin/extensions/dev.tomaxikz.extensioncore/settings', { [flag]: value });
      window.location.reload();
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
      setSaving(false);
    }
  }

  return (
    <Switch
      label='Create dedicated admin routes for extensions'
      description='Show each registered extension in the admin sidebar.'
      checked={enabled}
      disabled={!canUpdate || saving}
      onChange={(event) => void save(event.currentTarget.checked)}
    />
  );
}

class ExtensionCore extends Extension {
  private readonly capabilities = new CapabilityRegistry();

  public registerCapabilityV1(key: string, provider: Provider): boolean {
    return typeof this.getIndexVariable(flag) === 'boolean' && this.capabilities.register(key, provider);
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
                element: (
                  <>
                    <ManagerHome enabled={enabled === true} />
                    <CoreUpdates home />
                    <Health entries={entries()} />
                  </>
                ),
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
