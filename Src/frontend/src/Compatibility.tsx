import { faArrowRight, faCircleNodes, faLink, faLinkSlash } from '@fortawesome/free-solid-svg-icons';
import { Badge, Skeleton, Text, Title } from '@mantine/core';
import { useSyncExternalStore } from 'react';
import Card from '@/elements/data-display/Card.tsx';
import Icon from '@/elements/data-display/Icon.tsx';
import StatCard from '@/elements/data-display/StatCard.tsx';
import type { PartRegistry } from './partRegistry';
import { catalog } from './catalog';
import { CORE, type Registration } from './sdk/contract';
import { useInventory } from './sdk/useInventory';

const tx = (id: string) => 'dev.tomaxikz.' + id;
const DATABASES = 'com.tomaxikz.databaseseverywhere';
const names: Record<string, string> = {
  ...Object.fromEntries(catalog.map((item) => [item.id, item.name])),
  [DATABASES]: 'Databases Everywhere',
};

interface Connection {
  from: string;
  to: string;
  what: string;
  settings?: boolean;
}

const connections: Connection[] = [
  ...[tx('playermanager'), tx('configeditor'), tx('plugininstaller'), DATABASES].map((to) => ({
    from: tx('aiassistant'),
    to,
    what: 'The assistant can use ' + names[to] + ' for a user, within that user’s permissions.',
  })),
  ...[tx('aiassistant'), tx('plugininstaller')].map((to) => ({
    from: tx('sylas'),
    to,
    what: names[to] + ' follows the Sylas colors and corner rounding.',
  })),
  ...catalog
    .filter((item) => item.id !== CORE)
    .map((item) => ({
      from: item.id,
      to: CORE,
      what: 'Settings page is available in Tomaxikz Manager.',
      settings: true,
    })),
];

export function Compatibility({ entries, parts }: { entries: Registration[]; parts: PartRegistry }) {
  useSyncExternalStore(
    (listener) => parts.subscribe(listener),
    () => parts.currentVersion(),
  );
  const { list, canRead } = useInventory();
  const loading = canRead && !list.data && !list.isError;
  const installed = new Set(list.data?.extensions.map((e) => e.packageName) ?? []);
  const disabled = new Set(list.data?.disabled ?? []);
  const usable = (id: string) => installed.has(id) && !disabled.has(id);
  const name = (id: string) => names[id] ?? id;
  const shared = parts.describe().flatMap((part) => {
    const title = part.title.toLowerCase();
    if (part.providers.length === 0) {
      return part.users.map((user) => ({
        group: user,
        other: part.title,
        what: name(user) + ' can show ' + title + ' from other extensions. None is installed.',
        state: 'No provider',
      }));
    }
    return part.providers.flatMap((provider) =>
      part.users.length === 0
        ? [
            {
              group: provider.id,
              other: part.title,
              what: name(provider.id) + ' offers ' + title + '. No installed extension uses them.',
              state: 'Not used',
            },
          ]
        : part.users.map((user) => ({
            group: provider.id,
            other: name(user),
            what: part.title + ' from ' + name(provider.id) + ' are available in ' + name(user) + '.',
            state: 'Active',
          })),
    );
  });
  const fixed = connections
    .filter((c) => !list.data || installed.has(c.from) || installed.has(c.to))
    .map((c) => {
      const missing = [c.from, c.to].filter((id) => !usable(id));
      const wired =
        !c.settings ||
        entries.some((e) => e.packageName === c.from || catalog.find((item) => item.id === c.from)?.slug === e.slug);
      const state = missing.length ? 'Needs ' + missing.map(name).join(' and ') : wired ? 'Active' : 'Not connected';
      return { what: c.what, state, group: c.settings ? c.to : c.from, other: name(c.settings ? c.from : c.to) };
    });
  const rows = [...shared, ...fixed];
  const active = rows.filter((row) => row.state === 'Active').length;
  const groups = [...new Set(rows.map((row) => row.group))];

  return (
    <div className='flex flex-col gap-4'>
      <div className='grid gap-4 sm:grid-cols-3'>
        <StatCard icon={faCircleNodes} label='Connections' value={rows.length} loading={loading} />
        <StatCard icon={faLink} label='Active' value={active} loading={loading} />
        <StatCard icon={faLinkSlash} label='Inactive' value={rows.length - active} loading={loading} />
      </div>
      <div className='columns-1 gap-4 xl:columns-2'>
        {groups.map((group) => (
          <Card key={group} px='lg' py='md' className='mb-4 break-inside-avoid'>
            <Title order={5} className='pb-2'>
              {names[group] ?? group}
            </Title>
            {rows
              .filter((row) => row.group === group)
              .map((row) => (
                <div
                  key={row.other + row.what}
                  className='flex min-h-14 items-center gap-3 border-t border-(--mantine-color-default-border) py-2'
                >
                  <Icon icon={faArrowRight} className='shrink-0 text-(--mantine-color-dimmed)' />
                  <div className='min-w-0 flex-1'>
                    <div className='truncate text-sm font-semibold'>{row.other}</div>
                    <Text size='xs' c='dimmed'>
                      {row.what}
                    </Text>
                  </div>
                  {loading ? (
                    <Skeleton height={18} width={64} />
                  ) : (
                    <Badge
                      variant='outline'
                      className='shrink-0'
                      color={row.state === 'Active' ? 'green' : row.state === 'Not connected' ? 'red' : 'yellow'}
                    >
                      {row.state}
                    </Badge>
                  )}
                </div>
              ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
