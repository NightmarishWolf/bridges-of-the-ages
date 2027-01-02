// Gives the Windows program the game's icon and name
import fs from 'fs'; import { pathToFileURL } from 'url';
const { NtExecutable, NtExecutableResource, Resource, Data } = await import(pathToFileURL(process.env.CACHE + '/node_modules/resedit/dist/index.js')), f = 'out/win/Bridges of the Ages.exe', name = 'Bridges of the Ages';
const exe = NtExecutable.from(fs.readFileSync(f)), res = NtExecutableResource.from(exe), [a, b, c] = process.env.V.split('.').map(Number);
for (const g of Resource.IconGroupEntry.fromEntries(res.entries)) Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, Data.IconFile.from(fs.readFileSync('icon.ico')).icons.map(i => i.data));
const v = Resource.VersionInfo.fromEntries(res.entries)[0]; v.setFileVersion(a, b, c, 0); v.setProductVersion(a, b, c, 0);
v.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: name, FileDescription: name, CompanyName: 'NightmarishWolf', LegalCopyright: 'NightmarishWolf', OriginalFilename: name + '.exe', InternalName: name }); v.outputToResourceEntries(res.entries);
res.outputResource(exe); fs.writeFileSync(f, Buffer.from(exe.generate()));
