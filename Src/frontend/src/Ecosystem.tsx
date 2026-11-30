import {
  faArrowUpRightFromSquare,
  faCircleCheck,
  faCubes,
  faPuzzlePiece,
  faRotate,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { Anchor, Badge, Button, Skeleton, Switch, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import Card from '@/elements/data-display/Card.tsx';
import Icon from '@/elements/data-display/Icon.tsx';
import StatCard from '@/elements/data-display/StatCard.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { catalog, feedUrl } from './catalog';
import { available, feedSchema } from './releases';
import { CORE, published, type Registration } from './sdk/contract';
import { CoreInstallButton } from './sdk/CoreInstallButton';
import { latestCore, newerCore } from './sdk/coreRelease';
import { health } from './sdk/inventory';
import { useInventory } from './sdk/useInventory';

const flag = 'dedicated_admin_routes';

export function Catalog() {
  return (
    <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
      {catalog.map((item) => (
        <Card key={item.id} px='lg' py='md'>
          <div className='flex h-full flex-col gap-1'>
            <Title order={5}>{item.name}</Title>
            <Text size='sm'>{item.description}</Text>
            <Text size='xs' c='dimmed' className='mt-auto pt-2'>
              Needs {item.permissions}
            </Text>
            {published(item.source) && (
              <Anchor size='sm' href={item.source} target='_blank' rel='noreferrer'>
                Source and releases
              </Anchor>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

function stateColor(state: string) {
  if (state === 'Ready') return 'green';
  if (state === 'Startup failed' || state === 'Not installed') return 'red';
  return 'yellow';
}

function CoreCard({ installed }: { installed: string | undefined }) {
  const { list, status, canRead, canManage } = useInventory();
  const [checking, setChecking] = useState(false);
  const latest = useQuery({
    queryKey: ['tomaxikz', 'latest-core'],
    queryFn: ({ signal }) => latestCore(signal),
    enabled: canRead && !!installed,
    staleTime: 15 * 60000,
    refetchInterval: 3600000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const update = !!installed && !!latest.data && newerCore(installed, latest.data.version);
  const state = list.data && health(CORE, list.data, status.data, true);
  const canStage =
    state === 'Ready' &&
    canManage &&
    !list.data?.managementDisabled &&
    !!status.data &&
    !status.data.isBuilding &&
    !status.isError &&
    !list.isError;
  const line = latest.isError
    ? 'Could not reach GitHub to check for updates.'
    : !latest.data
      ? 'Checking for updates…'
      : update
        ? 'Version ' + latest.data.version + ' is available.'
        : 'You are on the latest release.';

  async function check() {
    setChecking(true);
    await latest.refetch();
    setChecking(false);
  }

  return (
    <Card px='lg' py='md'>
      <div className='flex flex-col gap-2'>
        <div className='flex items-center justify-between gap-2'>
          <Title order={5}>Extension Core</Title>
          <Badge variant='outline' color={update ? 'yellow' : 'green'} className={latest.data ? '' : 'invisible'}>
            {update ? 'Update available' : 'Up to date'}
          </Badge>
        </div>
        <Text size='sm' c='dimmed' className='min-h-5'>
          {line}
        </Text>
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant='default' size='xs' loading={checking} onClick={() => void check()}>
            Check for updates
          </Button>
          {update && canStage && (
            <CoreInstallButton
              label={'Update to ' + latest.data?.version}
              packageName={CORE}
              expectedVersion={latest.data?.version}
              onStaged={() => void status.refetch()}
            />
          )}
          {update && !canStage && canManage && (
            <Anchor size='sm' component={Link} to='/admin/extensions'>
              Manage extensions
            </Anchor>
          )}
        </div>
      </div>
    </Card>
  );
}

function NavigationCard({ enabled }: { enabled: boolean }) {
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
    <Card px='lg' py='md'>
      <div className='flex flex-col gap-3'>
        <Title order={5}>Navigation</Title>
        <Switch
          label='Dedicated admin routes'
          description='Also show each extension as its own link in the admin sidebar.'
          checked={enabled}
          disabled={!canUpdate || saving}
          onChange={(event) => void save(event.currentTarget.checked)}
        />
      </div>
    </Card>
  );
}

export function Home({ entries, enabled }: { entries: Registration[]; enabled: boolean }) {
  const { list, status, canRead, canManage } = useInventory();
  const feed = useQuery({
    queryKey: ['tomaxikz', 'releases', feedUrl],
    enabled: canRead && published(feedUrl),
    staleTime: 3600000,
    refetchInterval: 3600000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: async ({ signal }) => {
      const response = await fetch(feedUrl, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('Unable to download release feed.');
      return feedSchema.parse(await response.json());
    },
  });
  const inventory = list.data;
  const loading = canRead && !inventory && !list.isError;
  const known = [CORE, ...entries.map((e) => e.packageName ?? catalog.find((c) => c.slug === e.slug)?.id ?? '')];
  const ids = new Set(
    inventory
      ? [...inventory.extensions, ...(status.data?.pendingExtensions ?? [])].map((e) => e.packageName)
      : known.filter(Boolean),
  );
  const coreVersion = inventory?.extensions.find((e) => e.packageName === CORE)?.version;
  const items = [...ids]
    .flatMap((id) => {
      const item = catalog.find((c) => c.id === id);
      const entry = entries.find((e) => e.packageName === id || (!e.packageName && item?.slug === e.slug));
      if (!item && !entry && !id.startsWith('dev.tomaxikz.') && !id.startsWith('com.tomaxikz.')) return [];
      const extension = inventory?.extensions.find((e) => e.packageName === id);
      const pending = status.data?.pendingExtensions.find((e) => e.packageName === id);
      const state = inventory ? health(id, inventory, status.data, id === CORE || !!entry) : '';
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
          update: update || undefined,
        },
      ];
    })
    .sort((a, b) => Number(b.id === CORE) - Number(a.id === CORE) || a.name.localeCompare(b.name));
  const ready = items.filter((item) => item.state === 'Ready').length;
  const attention = items.length - ready;
  const updates = items.filter((item) => item.update).length;
  const note = list.isError
    ? 'Could not load the installed extensions.'
    : status.isError
      ? 'Pending rebuilds and update checks are not available on this panel.'
      : feed.isError
        ? 'The release feed could not be reached.'
        : '';

  return (
    <div className='flex flex-col gap-4'>
      <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard icon={faCubes} label='Extensions' value={items.length} loading={loading} />
        <StatCard icon={faCircleCheck} label='Ready' value={ready} loading={loading} />
        <StatCard icon={faTriangleExclamation} label='Need attention' value={attention} loading={loading} />
        <StatCard
          icon={faPuzzlePiece}
          label='Core version'
          value={coreVersion ?? 'Unknown'}
          details={updates ? updates + (updates === 1 ? ' update' : ' updates') : null}
          loading={loading}
        />
      </div>
      <div className='grid items-start gap-4 xl:grid-cols-3'>
        <Card px='lg' py='md' className='xl:col-span-2'>
          <div className='flex items-center justify-between gap-2 pb-2'>
            <Title order={5}>Extensions</Title>
            <Button
              variant='subtle'
              size='xs'
              leftSection={<Icon icon={faRotate} />}
              onClick={() => {
                void list.refetch();
                if (status.isEnabled) void status.refetch();
                if (feed.isEnabled) void feed.refetch();
              }}
            >
              Refresh
            </Button>
          </div>
          <div className='flex flex-col'>
            {items.map(({ id, name, extension, pending, state, update }) => (
              <div
                key={id}
                className='flex h-11 items-center gap-3 border-t border-(--mantine-color-default-border)'
                title={state === 'Startup failed' ? inventory?.failed[id] : undefined}
              >
                <span className='min-w-0 flex-1 truncate text-sm font-semibold'>{name}</span>
                {update && (
                  <Anchor size='xs' href={update.url} target='_blank' rel='noreferrer' title={update.changelog}>
                    {update.version} available <Icon icon={faArrowUpRightFromSquare} />
                  </Anchor>
                )}
                {state && state !== 'Ready' && canManage && (
                  <Anchor size='xs' component={Link} to='/admin/extensions'>
                    Manage
                  </Anchor>
                )}
                <span className='w-28 shrink-0 text-right text-xs text-(--mantine-color-dimmed)'>
                  {state ? (
                    <>
                      {extension?.version ?? 'Not installed'}
                      {pending && ' → ' + pending.version}
                    </>
                  ) : (
                    <Skeleton height={10} width={48} className='ml-auto' />
                  )}
                </span>
                <span className='flex w-48 shrink-0 justify-end'>
                  {state ? (
                    <Badge variant='outline' color={stateColor(state)}>
                      {state}
                    </Badge>
                  ) : (
                    <Skeleton height={18} width={64} />
                  )}
                </span>
              </div>
            ))}
          </div>
          {note && (
            <Text size='xs' c='dimmed' className='border-t border-(--mantine-color-default-border) pt-2'>
              {note}
            </Text>
          )}
        </Card>
        <div className='flex flex-col gap-4'>
          <CoreCard installed={coreVersion} />
          <NavigationCard enabled={enabled} />
        </div>
      </div>
    </div>
  );
}
