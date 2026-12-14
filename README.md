# Extension Core

Extension Core adds **Tomaxikz Manager** to the Calagopus admin sidebar. Open an extension’s tab to configure it. To give each extension its own sidebar link, turn on **Dedicated admin routes** under **Home**.

## Install

1. Download `dev_tomaxikz_extensioncore.c7s.zip` from the [latest release](https://github.com/Tomaxikz/Exensions-Core/releases/latest).
2. Upload it under **Admin → Extensions**, then rebuild and restart the panel.
3. Open **Admin → Tomaxikz Manager**. You can check for Core updates on **Home**.

## Build a release

Set the next version in `Src/Cargo.toml`, then sync `Src` to your Panel development checkout. From the Panel root, run `panel-rs extensions export dev.tomaxikz.extensioncore` and copy the resulting archive into `Exported/`. The release workflow checks its contents against the source before publishing.

## Connect an extension

Copy the [starter files](Src/starter/) into your frontend source directory, then copy the entire [SDK directory](Src/frontend/src/sdk/) beside the starter’s `index.tsx`. Register your settings component with its existing permission. Keep the extension card available when registration fails.

To offer installation from that card, bundle the [archive handler](Src/src/core_archive.rs) in your backend and call `core_archive::mount(builder, &state)` in `initialize_router`. For optional integrations such as file editors and theme presets, use the [shared parts API](Src/frontend/src/sdk/parts.tsx).
