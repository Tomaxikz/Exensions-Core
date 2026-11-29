// Copy frontend/src/sdk to ./sdk beside this extension entry point.
import { faPuzzlePiece } from '@fortawesome/free-solid-svg-icons';
import { Extension, type ExtensionContext } from 'shared';
import { CoreNotice } from './sdk/CoreNotice';
import { registerSettings } from './sdk/contract';
import { useAdminCan } from '@/plugins/usePermissions.ts';

const permission = 'extensions.read';
function Settings() {
  const allowed = useAdminCan(permission);
  if (!allowed) return null;
  return <p>Example extension settings</p>;
}

class Example extends Extension {
  private registered = false;
  public cardConfigurationPage = () => (
    <>{!this.registered && <CoreNotice />}<Settings /></>
  );

  public initialize(ctx: ExtensionContext) {
    this.registered = registerSettings(ctx, {
      name: 'Example', slug: 'example', packageName: this.packageName, permission,
      icon: faPuzzlePiece, component: Settings, dedicatedPath: '/example',
    });
    if (!this.registered) {
      ctx.extensionRegistry.routes.addAdminRoute({
        path: '/example', name: 'Example', permission, element: this.cardConfigurationPage,
      });
    }
  }
}
export default new Example();
