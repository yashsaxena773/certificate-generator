import sharp from './server/node_modules/sharp/lib/index.js';

const input = 'C:/Users/rs678/Downloads/Elegant AI Workshop Participation Certificate.png';
const output = 'server/uploads/RIF-AI-Workshop-Certificate-Template.png';

// The supplied certificate is used as the visual authority.  The panels
// replace the sample values with clean, dedicated dynamic-value areas.
const eraseValues = Buffer.from(`
  <svg width="1698" height="926" xmlns="http://www.w3.org/2000/svg">
    <rect x="400" y="398" width="900" height="53" fill="#fffdf7"/>
    <text x="438" y="438" font-family="Arial, sans-serif" font-size="29" font-weight="700" fill="#151c3b">This certificate is awarded with Certificate no-</text>
    <rect x="350" y="447" width="990" height="96" fill="#fffdf7"/>
  </svg>`);

await sharp(input)
  .composite([{ input: eraseValues, top: 0, left: 0 }])
  .png()
  .toFile(output);

console.log(output);

if (process.argv.includes('--preview')) {
  const sampleValues = Buffer.from(`
    <svg width="1698" height="926" xmlns="http://www.w3.org/2000/svg">
      <style>
        .number { font-family: Arial, sans-serif; font-size: 28px; font-weight: 700; fill: #171717; }
        .name { font-family: Georgia, serif; font-size: 88px; font-style: italic; font-weight: 700; fill: #14256c; }
      </style>
      <text class="number" x="1185" y="438" text-anchor="middle">RIF/2026/004</text>
      <text class="name" x="849" y="521" text-anchor="middle">Uday Chandra</text>
    </svg>`);
  await sharp(output).composite([{ input: sampleValues }]).png().toFile('certificate-preview.png');
  console.log('certificate-preview.png');
}
