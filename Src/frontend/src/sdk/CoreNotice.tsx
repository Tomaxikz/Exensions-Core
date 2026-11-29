import { Alert, Anchor, Button, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { Link } from "react-router";
import { CoreInstallButton } from "./CoreInstallButton";
import setExtensionEnabled from "@/api/admin/extensions/setExtensionEnabled.ts";
import { httpErrorToHuman } from "@/api/axios.ts";
import { CORE, CORE_ASSET } from "./contract";
import { health } from "./inventory";
import { useInventory } from "./useInventory";

// Mount only when registerSettings returned false.
export function CoreNotice() {
  const { list, status, canRead, canManage } = useInventory();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const state = list.data && health(CORE, list.data, status.data, false);
  const canUpload =
    state === "Not installed" &&
    canManage &&
    !list.data?.managementDisabled &&
    !!status.data &&
    !status.isError &&
    !list.isError &&
    !status.data.isBuilding;
  async function enable() {
    setBusy(true);
    try {
      await setExtensionEnabled(CORE, true);
      await list.refetch();
      setMessage("Core is enabled for the next panel restart.");
    } catch (err) {
      setMessage(httpErrorToHuman(err));
    } finally {
      setBusy(false);
    }
  }
  const info = !canRead
    ? "Extension Core is unavailable. An extension administrator can check its status."
    : list.isError
      ? "Could not read the installed extensions."
      : !state
        ? "Checking Extension Core…"
        : state === "Settings not registered"
          ? "Core is installed but its registration API is unavailable."
          : state === "Not installed" && canManage && !list.data?.managementDisabled && !status.data
            ? status.isError
              ? "Could not check pending installations."
              : "Checking pending installations…"
            : state;
  return (
    <Alert title="Extension Core" mb="sm">
      <Stack gap="xs">
        <Text size="sm">{info}</Text>
        {canUpload && (
          <>
            <CoreInstallButton
              label="Install Extension Core"
              onStaged={() => void status.refetch()}
            />
            <Anchor href={CORE_ASSET}>Download latest archive for manual upload</Anchor>
          </>
        )}
        {state === "Disabled" && canManage && (
          <Button loading={busy} onClick={() => void enable()}>
            Enable Core
          </Button>
        )}
        {state === "Startup failed" && <Text size="sm">{list.data?.failed[CORE]}</Text>}
        {message && <Text role="status">{message}</Text>}
        {canRead && (
          <Anchor component={Link} to="/admin/extensions">
            {state === "Pending rebuild"
              ? "Review pending rebuild"
              : state === "Restart required"
                ? "Review panel restart"
                : "Manage panel extensions"}
          </Anchor>
        )}
      </Stack>
    </Alert>
  );
}
