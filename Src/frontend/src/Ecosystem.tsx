import { Anchor, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { catalog, feedUrl } from './catalog';
import { available, feedSchema } from './releases';
import { CORE, published, type Registration } from './sdk/contract';
import { health } from './sdk/inventory';
import { useInventory } from './sdk/useInventory';

export function Catalog() {
  return (
    <Stack>
      {catalog.map((item) => (
        <Paper key={item.id} withBorder p='md'>
          <Title order={4}>{item.name}</Title>
          <Text>{item.description}</Text>
          <Text size='sm' c='dimmed'>
            Permissions · {item.permissions}
          </Text>
          {published(item.source) ? (
            <Anchor href={item.source}>Source and releases</Anchor>
          ) : (
            <Text size='sm'>Source repository pending publication</Text>
          )}
        </Paper>
      ))}
    </Stack>
  );
}

export function Health({ entries }: { entries: Registration[] }) {
  const { list, status, canRead, canManage } = useInventory();
  const feed = useQuery({
    queryKey: ['tomaxikz', 'releases', feedUrl],
    enabled: canRead && published(feedUrl),
    staleTime: 3600000,
    refetchInterval: 3600000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const response = await fetch(feedUrl, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('Unable to download release feed.');
      return feedSchema.parse(await response.json());
    },
  });
  if (!canRead) return null;
  if (!list.data)
    return <Text role='status'>{list.isError ? 'Could not load extension health.' : 'Loading extension health…'}</Text>;
  const inventory = list.data;
  const ids = new Set([...inventory.extensions, ...(status.data?.pendingExtensions ?? [])].map((e) => e.packageName));
  const coreVersion = inventory.extensions.find((e) => e.packageName === CORE)?.version;
  const items = [...ids]
    .flatMap((id) => {
      const item = catalog.find((c) => c.id === id);
      const entry = entries.find((e) => e.packageName === id || (!e.packageName && item?.slug === e.slug));
      if (!item && !entry && !id.startsWith('dev.tomaxikz.') && !id.startsWith('com.tomaxikz.')) return [];
      const extension = inventory.extensions.find((e) => e.packageName === id);
      const pending = status.data?.pendingExtensions.find((e) => e.packageName === id);
      const state = health(id, inventory, status.data, id === CORE || !!entry);
      const releases = id === CORE ? [] : (feed.data?.packages[id] ?? []);
      const update =
        extension &&
        coreVersion &&
        status.data &&
        available(releases, extension.version, status.data.runningPanelVersion, coreVersion);
      return [
        {
          id,
          name: item?.name ?? entry?.name ?? extension?.metadataToml.name ?? id,
          extension,
          pending,
          state,
          update,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(a.state === 'Ready' && !a.update) - Number(b.state === 'Ready' && !b.update) ||
        a.name.localeCompare(b.name),
    );
  return (
    <Stack mt='lg' gap='sm'>
      <Group justify='space-between'>
        <Title order={3}>Extension health</Title>
        <Button
          variant='subtle'
          size='xs'
          onClick={() => {
            void list.refetch();
            if (status.isEnabled) void status.refetch();
            if (feed.isEnabled) void feed.refetch();
          }}
        >
          Refresh
        </Button>
      </Group>
      {list.isError && <Text>Inventory refresh failed. Showing the last loaded inventory.</Text>}
      {status.isError && (
        <Text>Build status unavailable. Pending changes and compatibility checks may be incomplete.</Text>
      )}
      {!published(feedUrl) ? (
        <Text size='sm' c='dimmed'>
          Update checks for other extensions will start when their release feed is published.
        </Text>
      ) : feed.isError ? (
        <Text>Release feed unavailable.</Text>
      ) : (
        !status.data && (
          <Text size='sm'>Compatibility checks require the running panel version from extension management.</Text>
        )
      )}
      {items.map(({ id, name, extension, pending, state, update }) => (
        <Paper withBorder p='sm' key={id}>
          <Group justify='space-between'>
            <strong>{name}</strong>
            <Text size='sm'>
              {extension?.version ?? 'Awaiting installation'}
              {pending && ' → ' + pending.version}
            </Text>
          </Group>
          <Text size='sm'>
            {state}
            {state === 'Startup failed' && ' · ' + inventory.failed[id]}
          </Text>
          {update && (
            <>
              <Text>Update available · {update.version}</Text>
              <Text size='sm'>{update.changelog}</Text>
              <Text size='sm'>
                Panel {update.panel} · Core {update.core}
              </Text>
              <Anchor href={update.url}>Review release</Anchor>
            </>
          )}
          {state !== 'Ready' && canManage && (
            <Anchor component={Link} to='/admin/extensions'>
              Manage extension
            </Anchor>
          )}
        </Paper>
      ))}
    </Stack>
  );
}
