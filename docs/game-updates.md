# Game updates without opening a store window

Relève reads verified local installations and offers optional provider actions under Gaming. It never requests a game password, imports a session, writes launcher manifests or starts a game. A game appearing in Gaming gives no guarantee that a patch is available.

## Steam

The [local manifest flags](https://docs.rs/steamlocate/2.1.1/steamlocate/app/enum.StateFlag.html) can report a pending update even when the game is fully installed. Downloading, staging and paused states take precedence. Watch for download follows the selected game every two seconds while the panel is open. Steam must still schedule the download. An old manifest can lag behind the client. The optional minimized start checks the registered Steam executable and Valve signature before requesting -silent. Steam controls sign-in, queue order and timing.

[SteamCMDHelper](https://github.com/tunbridgep/SteamCMDHelper) illustrates the path mismatch between SteamCMD and existing Steam libraries. Its workaround creates symbolic links in library directories. [Steam Library Autoupdater](https://github.com/DONTWARRYIMMAFINE/docker-steam-library-autoupdater) runs a separate SteamCMD session with cached authentication. Neither approach establishes that an arbitrary Windows desktop library can be updated in place without disrupting the client, branches or DLC. [DepotDownloader](https://github.com/SteamRE/DepotDownloader) downloads depots. Downloading files alone cannot confirm a successful client-managed update.

## Epic Games

[Heroic](https://github.com/Heroic-Games-Launcher/HeroicGamesLauncher) uses [Legendary](https://github.com/legendary-gl/legendary) for Epic games. Legendary supports authenticated update checks and updates for installations it manages. Importing an existing game involves verification and launcher synchronization can modify state.

The experimental adapter pins the SHA-256 digest of the [0.21.1 x64 release](https://github.com/legendary-gl/legendary/releases/tag/0.21.1). On request it reads list-installed JSON and verifies local executables. It rechecks the selected game before requesting install with --update-only and --skip-dlcs. Only the expected title-specific confirmation receives a single yes. Other prompts can fail or time out. A fresh inventory reports whether the installed version changed. No claim is made about currency if it did not change. Avoid custom aliases and concurrent launcher activity. Validate live downloads in a dedicated test library before relying on this preview.
