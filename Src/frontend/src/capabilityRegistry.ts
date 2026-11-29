import type { Provider } from './sdk/capabilities';

export class CapabilityRegistry {
  private readonly providers = new Map<string, Map<string, Provider>>();

  register(key: string, provider: Provider): boolean {
    if (!key.trim() || typeof provider?.id !== 'string' || !provider.id.trim()) return false;
    const entries = this.providers.get(key) ?? new Map<string, Provider>();
    if (entries.has(provider.id)) return entries.get(provider.id) === provider;
    entries.set(provider.id, provider);
    this.providers.set(key, entries);
    return true;
  }

  list(key: string): Provider[] {
    return Array.from(this.providers.get(key)?.values() ?? []);
  }
}
