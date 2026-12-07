const { execFileSync } = require('child_process');
const path = require('path');

// texto de um pdf (Buffer) usando o ler-pdf.js num processo separado
function textoDoPdf(buffer) {
  return execFileSync(process.execPath, [path.join(__dirname, 'ler-pdf.js')], { input: buffer }).toString();
}

module.exports = { textoDoPdf };
