# Windows 11 coverage survey

Prioritize **who owns the installation**. An app name alone cannot identify its channel, edition, account, subscription or update rights. This is a research backlog, not a list of supported products. Examples guide validation with real installations. Never upload an inventory to match this list.

## General software

| Channel | Representative test cases | Decision |
|---|---|---|
| [WinGet](https://learn.microsoft.com/en-us/windows/package-manager/winget/upgrade) | Chrome, Firefox, Brave, Opera, Vivaldi, 7-Zip, WinRAR, VLC, OBS, Audacity, Blender, GIMP, Krita, Inkscape, LibreOffice, SumatraPDF, Notepad++, PowerToys, ShareX, Everything, KeePassXC, Bitwarden, Discord, Zoom, Slack, Signal, Spotify | Query the local catalog dynamically. Test user vs machine scope, portable versions, pins, self-updaters and architecture. Never promise that a particular release is listed. |
| [Uninstall registry](https://learn.microsoft.com/en-us/windows/win32/msi/uninstall-registry-key) | MSI, vendor installers, old or offline software | Read both views and hives. Hide system components. Keep evidence separate until an exact identity can link it. Never run uninstall strings. |
| [Store](https://support.microsoft.com/en-us/windows/apps/turn-on-automatic-app-updates) and Xbox | Photos, Terminal, Calculator, Phone Link, Game Pass, Minecraft | Prefer Store library and Xbox management. Distinguish application packages from frameworks, resources and game entitlements. |
| Vendor suites | Microsoft 365, Adobe Creative Cloud, Autodesk Access, JetBrains Toolbox, Visual Studio Installer, Unity Hub, Unreal Engine, Docker Desktop | Direct users to the owning manager. Preserve channels, workloads, projects and licenses. |
| Developer tools | VS Code, Git, GitHub Desktop, PowerShell, Python, Node.js, .NET SDK, Java, Go, Rust, WSL, Android Studio | Track installed editions separately. Avoid upgrading project dependencies, virtual environments, runtimes or side-by-side SDKs in bulk. |
| Other managers | Chocolatey, Scoop, Ninite, portable apps | Evaluate opt-in read-only adapters. Never run package scripts during discovery or double-install across channels. |
| Sensitive software | VPNs, endpoint security, backup clients, password managers, disk encryption, OneDrive, Dropbox, Google Drive | Prefer vendor-managed maintenance. Test service interruptions, managed policies and restart requirements before bulk eligibility. |

## Games and marketplaces

Separate the launcher version from each library entry. Installation evidence may include tools, dedicated servers, demos, DLC or stale records. Avoid running games or reading account databases.

| Priority | Channel | Evidence and action |
|---|---|---|
| 1 | [Steam](https://help.steampowered.com/en/faqs/view/71ab-698d-57eb-178c) | Discover multiple libraries and local app manifests. Show installed build identifier. Let Steam manage downloads, branches, Workshop and verification. [Format reference](https://docs.rs/steamlocate/latest/steamlocate/app/struct.App.html). |
| 1 | [Epic Games](https://www.epicgames.com/help/c-32735058/c-31292734/a12539006?lang=en-US) | Read local item manifests. Skip incomplete entries. Keep library updates in Epic. [Community format reference](https://github.com/legendary-gl/legendary/blob/master/legendary/models/egl.py). |
| 2 | [GOG Galaxy](https://support.gog.com/hc/en-us/articles/360003905178-Will-GOG-GALAXY-keep-all-my-games-up-to-date) | Separate GOG installations from linked external libraries and offline installers. |
| 2 | [EA app](https://help.ea.com/en/articles/platforms/download-and-play-ea-app-games/), [Ubisoft Connect](https://www.ubisoft.com/en-gb/help/connectivity-and-performance/article/changing-download-options-in-ubisoft-connect/000061161), Battle.net, Rockstar Games Launcher, Riot Client | Detect clients first. Validate each library format independently. A Steam purchase may still require a second launcher. |
| 2 | Xbox, Microsoft Store, Game Pass | Validate packaged and unpackaged titles separately. Do not traverse protected WindowsApps directories or infer ownership. |
| 3 | itch.io, Amazon Games, Humble, EA Play, HoYoPlay, Wargaming Game Center, War Thunder, Minecraft launchers, Roblox, Meta Quest Link | Distinguish subscription, storefront and standalone patcher. Verify local evidence and safe destinations before adding actions. |
| 3 | Heroic, Playnite, Galaxy integrations, Mod Organizer 2, Vortex, CurseForge, EA and Steam overlays | Aggregators can repeat entries from other stores. Keep mods, saves and profile data outside the updater. |

## Windows and hardware

- [Windows Update Agent](https://learn.microsoft.com/windows/win32/api/wuapi/nf-wuapi-iupdatesearcher-search) is used on demand for applicability. [Windows Settings](https://learn.microsoft.com/windows/apps/develop/launch/launch-settings-app) is the installation destination. Respect managed update policies.
- [Video controllers](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller) expose installed versions. Validate hybrid laptops, virtual adapters and multiple GPUs. Preserve [NVIDIA](https://www.nvidia.com/en-us/software/nvidia-app/) Game Ready versus Studio choice. Prefer OEM guidance for laptops, [AMD](https://www.amd.com/en/resources/support-articles/faqs/gpu-131.html) and [Intel](https://www.intel.com/content/www/us/en/support/detect.html) tools for compatible devices. Do not compare marketing versions with Windows driver strings.
- Chipset, audio, Bluetooth, Ethernet, Wi-Fi, Thunderbolt and storage need hardware matching. Evaluate Dell Command Update, Lenovo Vantage, HP Support Assistant, MyASUS and Surface separately.
- Peripherals and storage include Logitech G HUB, Options+, Corsair iCUE, Razer Synapse, SteelSeries GG, Samsung Magician and printer utilities. Firmware, BIOS, docks and SSDs stay manual. Never flash automatically.

## Acceptance gate

Require a documented interface or a tested read-only local format, minimal fields, stable IDs, missing-provider and malformed-data fixtures, bounded work and explicit user action. Verify Windows behavior before promoting a provider. Unknown is the default when the publisher has not confirmed applicability.
