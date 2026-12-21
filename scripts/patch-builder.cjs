// electron-builder runs the NSIS stub under wine to get the uninstaller.
// Use its JS UninstallerReader on linux too (it already does this on macOS).
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', 'app-builder-lib', 'out', 'targets', 'nsis', 'NsisTarget.js');
if (!fs.existsSync(file)) process.exit(0);
let src = fs.readFileSync(file, 'utf8');
const needle = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
const patched = 'if ((0, macosVersion_1.isMacOsCatalina)() || process.platform === "linux") {';
if (src.includes(patched)) {
  console.log('[spiked] electron-builder NSIS patch already applied');
} else if (src.includes(needle)) {
  src = src.replace(needle, patched);
  fs.writeFileSync(file, src);
  console.log('[spiked] electron-builder NSIS patch applied (no Wine needed on Linux)');
} else {
  console.warn('[spiked] NSIS patch point not found; Linux builds of the .exe may need Wine');
}
