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
    <>{!this.registered && <CoreNotice packageName={this.packageName} />}<Settings /></>
  );

  public initialize(ctx: ExtensionContext) {
    this.registered = registerSettings(ctx, {
      name: 'Example', slug: 'example', packageName: this.packageName, permission,
      icon: faPuzzlePiece, component: Settings, dedicatedPath: '/example',
    });
  }
}
export default new Example();

// Sharing with other extensions (optional). See "Sharing parts between extensions" in the README.
//
//   import { declarePartUse, FILE_EDITOR, getParts, providePart } from './sdk/parts';
//
//   providePart(ctx, FILE_EDITOR, { id: this.packageName, label: 'Example', value: { matches, component } });
//   declarePartUse(ctx, FILE_EDITOR, this.packageName);
//   const editors = getParts(ctx, FILE_EDITOR);
//
// Each call returns false or an empty list when Core or the other extension is not installed.
