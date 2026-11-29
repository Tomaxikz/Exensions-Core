import { Alert, Anchor, Button, Code, Stack, Text } from '@mantine/core';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { Link } from 'react-router';
import setExtensionEnabled from '@/api/admin/extensions/setExtensionEnabled.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { CORE, CORE_ASSET } from './contract';
import { CoreInstallButton } from './CoreInstallButton';
import { health } from './inventory';
import { useInventory } from './useInventory';

// Mount only when registerSettings returned false.
export function CoreNotice({ packageName }: { packageName: string }) {
  const { list, status, canRead, canManage } = useInventory();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const state = list.data && health(CORE, list.data, status.data, false);
  const missing = state === 'Not installed';
  const [staged, setStaged] = useState(false);
  const httpStatus = isAxiosError(status.error) ? status.error.response?.status : undefined;
  const unsupported = httpStatus === 501 || httpStatus === 404;
  const forbidden = httpStatus === 403 || httpStatus === 401;
  const canUpload =
    missing &&
    !staged &&
    canManage &&
    !list.data?.managementDisabled &&
    !unsupported &&
    !forbidden &&
    !status.data?.isBuilding &&
    !list.isError &&
    (!!status.data || status.isError);
  async function enable() {
    setBusy(true);
    try {
      await setExtensionEnabled(CORE, true);
      await list.refetch();
      setMessage('Core is enabled for the next panel restart.');
    } catch (err) {
      setMessage(httpErrorToHuman(err));
    } finally {
      setBusy(false);
    }
  }
  const info = !canRead
    ? 'Extension Core is unavailable. An extension administrator can check its status.'
    : list.isError
      ? 'Could not read the installed extensions.'
      : !state
        ? 'Checking Extension Core…'
        : state === 'Settings not registered'
          ? 'Core is installed but its registration API is unavailable.'
          : missing
            ? staged
              ? 'Core was uploaded and the panel rebuild was requested.'
              : 'Extension Core is missing.'
            : state;
  return (
    <Alert title='Extension Core' mb='sm'>
      <Stack gap='xs'>
        <Text size='sm'>{info}</Text>
        {canUpload && (
          <>
            <CoreInstallButton
              label='Install Extension Core and rebuild'
              packageName={packageName}
              onStaged={() => {
                setStaged(true);
                void status.refetch();
              }}
            />
          </>
        )}
        {missing && !staged && (
          <>
            {unsupported && (
              <Text size='sm'>
                This panel does not offer web installation. On a source installation, download the archive and run{' '}
                <Code>panel-rs extensions add dev_tomaxikz_extensioncore.c7s.zip</Code> from the panel directory, then
                rebuild.
              </Text>
            )}
            {list.data?.managementDisabled && (
              <Text size='sm'>Web installation is disabled by the panel administrator.</Text>
            )}
            {forbidden && <Text size='sm'>The panel denied access to extension management.</Text>}
            {status.isError && !forbidden && !unsupported && (
              <Text size='sm'>Pending builds are unavailable. Check the panel before staging another copy.</Text>
            )}
            {status.data?.isBuilding && <Text size='sm'>A build is in progress.</Text>}
            <Anchor href={CORE_ASSET}>Download latest Extension Core archive</Anchor>
          </>
        )}
        {state === 'Disabled' && canManage && (
          <Button loading={busy} onClick={() => void enable()}>
            Enable Core
          </Button>
        )}
        {state === 'Startup failed' && <Text size='sm'>{list.data?.failed[CORE]}</Text>}
        {message && <Text role='status'>{message}</Text>}
        {canRead && (
          <Anchor component={Link} to='/admin/extensions'>
            {state === 'Pending rebuild'
              ? 'Review pending rebuild'
              : state === 'Restart required'
                ? 'Review panel restart'
                : 'Manage panel extensions'}
          </Anchor>
        )}
      </Stack>
    </Alert>
  );
}
