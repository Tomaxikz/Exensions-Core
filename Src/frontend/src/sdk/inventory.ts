import type { AdminExtensionList } from "@/api/admin/extensions/getAdminExtensions.ts";
import type { ExtensionStatus } from "@/api/admin/extensions/manage/getExtensionStatus.ts";

export function health(
  id: string,
  list: AdminExtensionList,
  status: ExtensionStatus | undefined,
  registered: boolean,
) {
  const has = (items: { packageName: string }[] | undefined) =>
    items?.some((item) => item.packageName === id);
  if (has(status?.pendingExtensions)) return "Pending rebuild";
  if (has(status?.removedExtensions)) return "Removal pending";
  if (list.disabled.includes(id) !== list.pendingDisabled.includes(id)) return "Restart required";
  if (list.disabled.includes(id)) return "Disabled";
  if (Object.hasOwn(list.failed, id)) return "Startup failed";
  if (has(list.extensions)) return registered ? "Ready" : "Settings not registered";
  return "Not installed";
}
