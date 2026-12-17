// Download only at build time. The desktop app never installs a global module.
import { createHash } from "node:crypto";
import { copyFile, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";

const version = "1.30.320";
const expected =
    "6cffac6e5ddc61d10512e9b03235df2578825327b92a76d9b24ddf43ab33e8d9";
const url =
    "https://www.powershellgallery.com/api/v2/package/Microsoft.WinGet.Client/" +
    version;
const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
if (!response.ok)
    throw Error("PowerShell Gallery returned HTTP " + response.status);
const archive = new Uint8Array(await response.arrayBuffer());
if (createHash("sha256").update(archive).digest("hex") !== expected)
    throw Error("WinGet module checksum mismatch");

const dir = fileURLToPath(
    new URL("../src-tauri/vendor/Microsoft.WinGet.Client", import.meta.url),
);
const rootFiles = [
    "Microsoft.WinGet.Client.psd1",
    "Format.ps1xml",
    "NOTICE.txt",
];
const files = unzipSync(archive, {
    filter: ({ name }) =>
        rootFiles.includes(name) ||
        /^net48\/(?:[\w.-]+\/)*[\w.-]+\.(dll|winmd)$/.test(name),
});
for (const name of [...rootFiles, "net48/Microsoft.WinGet.Client.Cmdlets.dll"])
    if (!files[name]) throw Error("Incomplete WinGet package");

await rm(dir, { recursive: true, force: true });
for (const [name, data] of Object.entries(files)) {
    const file = join(dir, name);
    await mkdir(join(file, ".."), { recursive: true });
    await writeFile(file, data);
}
await copyFile(
    new URL("WinGet-LICENSE.txt", import.meta.url),
    join(dir, "LICENSE.txt"),
);
console.log(
    "Prepared Microsoft.WinGet.Client " + version + " for Windows PowerShell.",
);
