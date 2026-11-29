import { Alert, Anchor, Button, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router';
import addExtension from '@/api/admin/extensions/manage/addExtension.ts';
import setExtensionEnabled from '@/api/admin/extensions/setExtensionEnabled.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { CORE, CORE_ASSET, published } from './contract';
import { health } from './inventory';
import { useInventory } from './useInventory';

// Mount only when registerSettings returned false.
export function CoreNotice() {
  const { list, status, canRead, canManage } = useInventory();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [license, setLicense] = useState<{ file: File; text: string } | null>(null);
  const state = list.data && health(CORE, list.data, status.data, false);
  const canUpload =
    state === 'Not installed' &&
    canManage &&
    !list.data?.managementDisabled &&
    !!status.data &&
    !status.isError &&
    !list.isError &&
    !status.data.isBuilding;
  async function install(accepted?: File) {
    setBusy(true);
    setMessage('');
    try {
      let file = accepted;
      if (!file) {
        const response = await fetch(CORE_ASSET, { credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('Release download failed.');
        file = new File([await response.blob()], 'dev_tomaxikz_extensioncore.c7s.zip');
      }
      const result = await addExtension(file, !!accepted);
      if (result.needsLicenseAcceptance) {
        setLicense({
          file,
          text: result.extension.metadataToml.licenseText ?? 'Review the release license before continuing.',
        });
      } else {
        setLicense(null);
        setMessage('Core is staged. Open panel extensions to rebuild and restart.');
        await status.refetch();
      }
    } catch (err) {
      setMessage(httpErrorToHuman(err));
    } finally {
      setBusy(false);
    }
  }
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
          : state === 'Not installed' && canManage && !list.data?.managementDisabled && !status.data
            ? status.isError
              ? 'Could not check pending installations.'
              : 'Checking pending installations…'
            : state;
  return (
    <Alert title='Extension Core' mb='sm'>
      <Stack gap='xs'>
        <Text size='sm'>{info}</Text>
        {canUpload && !license && (
          <>
            <Button w='fit-content' disabled={!published(CORE_ASSET)} loading={busy} onClick={() => void install()}>
              Install Extension Core
            </Button>
            {published(CORE_ASSET) ? (
              <Anchor href={CORE_ASSET}>Download archive for manual upload</Anchor>
            ) : (
              <Text size='sm'>The release URL will be available after publication.</Text>
            )}
          </>
        )}
        {license && canUpload && (
          <>
            <Text style={{ whiteSpace: 'pre-wrap' }}>{license.text}</Text>
            <Button loading={busy} onClick={() => void install(license.file)}>
              Accept license and install
            </Button>
            <Button variant='subtle' onClick={() => setLicense(null)}>
              Cancel
            </Button>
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
