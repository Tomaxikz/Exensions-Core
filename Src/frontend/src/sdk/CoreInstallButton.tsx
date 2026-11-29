import { Button, Text } from "@mantine/core";
import { useState } from "react";
import addExtension from "@/api/admin/extensions/manage/addExtension.ts";
import { httpErrorToHuman } from "@/api/axios.ts";
import { downloadCore, latestCore } from "./coreRelease";

export function CoreInstallButton({
  label,
  expectedVersion,
  onStaged,
}: {
  label: string;
  expectedVersion?: string;
  onStaged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [license, setLicense] = useState<{ file: File; text: string } | null>(null);
  async function stage(accepted?: File) {
    setBusy(true);
    setMessage("");
    try {
      let file = accepted;
      if (!file) {
        const latest = await latestCore();
        if (expectedVersion && latest.version !== expectedVersion)
          throw new Error("A different release is now available. Check for updates again.");
        file = await downloadCore(latest);
      }
      const result = await addExtension(file, !!accepted);
      if (result.needsLicenseAcceptance) {
        setLicense({
          file,
          text:
            result.extension.metadataToml.licenseText ??
            "Review the release license before continuing.",
        });
      } else {
        setLicense(null);
        setMessage("Core is staged. Open panel extensions to rebuild and restart.");
        onStaged();
      }
    } catch (err) {
      setMessage(httpErrorToHuman(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {license && <Text style={{ whiteSpace: "pre-wrap" }}>{license.text}</Text>}
      <Button w="fit-content" loading={busy} onClick={() => void stage(license?.file)}>
        {license ? "Accept license and continue" : label}
      </Button>
      {license && (
        <Button disabled={busy} variant="subtle" onClick={() => setLicense(null)}>
          Cancel
        </Button>
      )}
      {message && <Text role="status">{message}</Text>}
    </>
  );
}
