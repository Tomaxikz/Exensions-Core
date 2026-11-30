import type { Provider } from './sdk/capabilities';
import { PartRegistry } from './partRegistry';

// The first registration API. Kept so extensions built against it keep working; it stores into the same
// registry as parts.
export class CapabilityRegistry {
  constructor(private readonly parts: PartRegistry = new PartRegistry()) {}

  register(key: string, provider: Provider): boolean {
    const label = (provider as { label?: unknown } | undefined)?.label;
    return this.parts.provide(key, undefined, {
      id: provider?.id,
      label: typeof label === 'string' ? label : provider?.id,
      value: provider,
    });
  }

  list(key: string): Provider[] {
    return this.parts.list(key).map((provided) => provided.value as Provider);
  }
}
