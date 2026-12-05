import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import multer from 'multer'; import XLSX from 'xlsx'; import sharp from 'sharp'; import nodemailer from 'nodemailer'; import path from 'path'; import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploads = path.join(__dirname, 'uploads');
const app = express();
const upload = multer({ dest: uploads, limits: { fileSize: 15 * 1024 * 1024 } });

app.use(cors()); app.use(express.json({ limit: '2mb' })); app.use('/uploads', express.static(uploads));
const clean = row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase().replace(/\s+/g, '_'), String(value ?? '').trim()]));
const escapeXml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const certificateNumber = index => `RIF/2026/${String(index + 1).padStart(3, '0')}`;

app.post('/api/sheet', upload.single('sheet'), (req, res) => { try { const wb = XLSX.readFile(req.file.path); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }).map(clean); const students = rows.filter(row => row.name && row.email); if (!students.length) throw Error('No rows with both "name" and "email" were found.'); res.json({ students }); } catch (error) { res.status(400).json({ error: error.message }); } });
app.post('/api/template', upload.single('template'), async (req, res) => { try { if (!req.file?.mimetype.startsWith('image/')) throw Error('Please upload a PNG or JPG template.'); const ext = req.file.mimetype === 'image/png' ? '.png' : '.jpg'; const file = `template-${Date.now()}${ext}`; await sharp(req.file.path).rotate().toFile(path.join(uploads, file)); res.json({ template: { file, url: `/uploads/${file}` } }); } catch (error) { res.status(400).json({ error: error.message }); } });
const text = (message, row) => message.replace(/{{\s*([^}]+)\s*}}/g, (_, key) => row[key.trim().toLowerCase().replace(/\s+/g, '_')] || '');

// Coordinates match the dedicated number and recipient-name areas of the RIF certificate template.
async function certificate(template, student, index, namePlacement, numberPlacement, textStyle = {}) {
  const source = path.join(uploads, template.file);
  const meta = await sharp(source).metadata(); const w = meta.width || 1600; const h = meta.height || 1130;
  // The template reserves the centre line for the recipient and the end of
  // the award sentence for the sequential certificate number.
  const styleNumber = (value, fallback, min, max) => Math.max(min, Math.min(max, Number(value) || fallback));
  const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const nameSize = Math.round(w * styleNumber(textStyle.nameSize, 52, 10, 120) / 1000);
  const numberSize = Math.round(w * styleNumber(textStyle.numberSize, 16.5, 8, 70) / 1000);
  const nameColor = safeColor(textStyle.nameColor, '#14256c'); const numberColor = safeColor(textStyle.numberColor, '#171717');
  const placement = namePlacement && Number.isFinite(Number(namePlacement.x)) && Number.isFinite(Number(namePlacement.y))
    ? { x: Math.max(0, Math.min(100, Number(namePlacement.x))), y: Math.max(0, Math.min(100, Number(namePlacement.y))) }
    : { x: 50, y: 56.3 };
  const numberPosition = numberPlacement && Number.isFinite(Number(numberPlacement.x)) && Number.isFinite(Number(numberPlacement.y))
    ? { x: Math.max(0, Math.min(100, Number(numberPlacement.x))), y: Math.max(0, Math.min(100, Number(numberPlacement.y))) }
    : { x: 69.8, y: 47.3 };
  const nameX = Math.round(w * placement.x / 100); const nameY = Math.round(h * placement.y / 100);
  const numberX = Math.round(w * numberPosition.x / 100); const numberY = Math.round(h * numberPosition.y / 100);
  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    <style>
      .certificate-number { font-family: Arial, sans-serif; font-size: ${numberSize}px; font-weight: 700; fill: ${numberColor}; letter-spacing: .4px; }
      .student-name { font-family: Georgia, 'Times New Roman', serif; font-size: ${nameSize}px; font-style: italic; font-weight: 700; fill: ${nameColor}; }
    </style>
    <text class="certificate-number" x="${numberX}" y="${numberY}" text-anchor="middle">${escapeXml(certificateNumber(index))}</text>
    <text class="student-name" x="${nameX}" y="${nameY}" text-anchor="middle">${escapeXml(student.name)}</text>
  </svg>`;
  return sharp(source).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).png().toBuffer();
}

app.post('/api/certificates/preview', async (req, res) => { try { const { students, template, namePlacement, numberPlacement, textStyle } = req.body; if (!students?.length || !template) throw Error('Upload both student data and a template first.'); const file = `preview-${Date.now()}.png`; await sharp(await certificate(template, students[0], 0, namePlacement, numberPlacement, textStyle)).toFile(path.join(uploads, file)); res.json({ message: `Preview created for ${students[0].name} (${certificateNumber(0)}).`, previewUrl: `/uploads/${file}` }); } catch (error) { res.status(400).json({ error: error.message }); } });
app.post('/api/certificates/send', async (req, res) => { try { const { students, template, message, namePlacement, numberPlacement, textStyle } = req.body; if (!students?.length || !template) throw Error('Upload both student data and a template first.'); if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) throw Error('Email is not configured. Add SMTP_HOST, SMTP_USER, and SMTP_PASS to the server environment.'); const port = +(process.env.SMTP_PORT || 587); const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 45_000 }); await transport.verify(); await Promise.all(students.map(async (student, index) => transport.sendMail({ from: process.env.FROM_EMAIL || process.env.SMTP_USER, to: student.email, subject: 'Your certificate is ready', text: text(message, student), attachments: [{ filename: `Certificate-${certificateNumber(index).replaceAll('/', '-')}-${student.name.replace(/\W+/g, '-')}.png`, content: await certificate(template, student, index, namePlacement, numberPlacement, textStyle) }] }))); res.json({ message: `Sent ${students.length} personalized certificate email${students.length === 1 ? '' : 's'}.` }); } catch (error) { console.error('Certificate email failed:', error); const reason = error.code === 'ETIMEDOUT' ? 'Could not reach the SMTP server. Check SMTP_HOST/SMTP_PORT and your provider firewall.' : error.responseCode === 535 ? 'SMTP sign-in was rejected. Check the account password or app password.' : error.message; res.status(502).json({ error: reason }); } });
app.listen(process.env.PORT || 4000, () => console.log(`CertiFlow server at http://localhost:${process.env.PORT || 4000}`));
