// le um pdf pela entrada padrao e imprime o texto.
// roda fora do jest porque o pdf-parse usa import() e o jest nao deixa
const { PDFParse } = require('pdf-parse');

const partes = [];
process.stdin.on('data', (p) => partes.push(p));
process.stdin.on('end', async () => {
  const r = await new PDFParse({ data: Buffer.concat(partes) }).getText();
  process.stdout.write(r.text);
});
