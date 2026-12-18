# Game updates without opening a store window

Relève reads verified local installations. It never requests a game password, imports a session, writes launcher manifests or starts a game. A game appearing in Gaming gives no guarantee that a patch is available.

## Steam

The [local manifest flags](https://docs.rs/steamlocate/2.1.1/steamlocate/app/enum.StateFlag.html) can report a pending update even when the game is fully installed. Downloading, staging and paused states take precedence. Watch for download follows the selected game every two seconds while the panel is open. Steam must still schedule the download. An old manifest can lag behind the client.

[SteamCMDHelper](https://github.com/tunbridgep/SteamCMDHelper) illustrates the path mismatch between SteamCMD and existing Steam libraries. Its workaround creates symbolic links in library directories. [Steam Library Autoupdater](https://github.com/DONTWARRYIMMAFINE/docker-steam-library-autoupdater) runs a separate SteamCMD session with cached authentication. Neither approach establishes that an arbitrary Windows desktop library can be updated in place without disrupting the client, branches or DLC. [DepotDownloader](https://github.com/SteamRE/DepotDownloader) downloads depots. Downloading files alone cannot confirm a successful client-managed update.

## Epic Games

[Heroic](https://github.com/Heroic-Games-Launcher/HeroicGamesLauncher) uses [Legendary](https://github.com/legendary-gl/legendary) for Epic games. Legendary supports authenticated update checks and updates for installations it manages. Importing an existing game involves verification and launcher synchronization can modify state.

The narrowest future integration would detect a separately configured provider, confirm that it already manages the exact installation, then offer a user-requested check. First validate identity, missing authentication, launcher conflicts, disk space, interrupted downloads and post-update versions in an isolated test library. Never silently import the official launcher's library or reuse account secrets.
