import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// A Vercel build must not use the localhost URL from a developer's .env file.
const configuredApi = import.meta.env.VITE_API_URL;
const API = ((import.meta.env.PROD && (!configuredApi || /localhost|127\.0\.0\.1/.test(configuredApi)))
  ? 'https://certificate-generator-36xh.onrender.com'
  : (configuredApi || 'http://localhost:4000')).replace(/\/$/, '');

async function request(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 55_000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = (response.headers.get('content-type') || '').includes('application/json')
      ? await response.json() : { error: await response.text() };
    if (!response.ok) throw Error(data.error || `Request failed (${response.status})`);
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw Error('The server took too long to respond. Please try again in a minute.');
    throw error;
  } finally { window.clearTimeout(timeout); }
}

function App() {
  const [students, setStudents] = useState([]);
  const [template, setTemplate] = useState(null);
  const [message, setMessage] = useState('Hi {{name}},\n\nCongratulations on completing {{course}}! Your certificate is attached.\n\nThank you for learning with us.');
  const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false); const [previewUrl, setPreviewUrl] = useState('');
  const [namePlacement,setNamePlacement]=useState(null),[numberPlacement,setNumberPlacement]=useState(null),[field,setField]=useState('name');
  const [textStyle,setTextStyle]=useState({nameSize:52,numberSize:16.5,nameColor:'#14256c',numberColor:'#171717'});
  const place=event=>{const b=event.currentTarget.getBoundingClientRect(),p={x:(event.clientX-b.left)/b.width*100,y:(event.clientY-b.top)/b.height*100};field==='name'?setNamePlacement(p):setNumberPlacement(p)};
  const ready = students.length && template;
  async function upload(kind, file) {
    if (!file) return; setBusy(true); setStatus('Uploading…'); setPreviewUrl('');
    const body = new FormData(); body.append(kind, file);
    try { const data = await request(`${API}/api/${kind}`, { method: 'POST', body }); kind === 'sheet' ? setStudents(data.students) : setTemplate(data.template); setStatus(kind === 'sheet' ? `${data.students.length} students imported.` : 'Certificate template uploaded.'); } catch (error) { setStatus(`Error: ${error.message}`); } finally { setBusy(false); }
  }
  async function send(mode) {
    setBusy(true); setStatus(mode === 'preview' ? 'Creating preview…' : 'Sending certificates…');
    try { const data = await request(`${API}/api/certificates/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ students, template, message,namePlacement,numberPlacement,textStyle }) }); setStatus(data.message); setPreviewUrl(data.previewUrl ? `${API}${data.previewUrl}` : ''); } catch (error) { setStatus(`Error: ${error.message}`); } finally { setBusy(false); }
  }
  return <main>
    <nav><div className="brand"><span>✦</span> CertiFlow</div><div className="navtag">Certificate delivery studio</div></nav>
    <section className="hero"><p className="eyebrow">AUTOMATED CERTIFICATES</p><h1>Make every achievement<br/><em>feel personal.</em></h1><p>Import your student list, add a certificate design, and deliver a thoughtful recognition in a few clicks.</p></section>
    <section className="workspace">
      <div className="steps"><div className="step active"><b>01</b><span>Import students</span></div><div className="line"/><div className={template ? 'step active' : 'step'}><b>02</b><span>Upload certificate</span></div><div className="line"/><div className={ready ? 'step active' : 'step'}><b>03</b><span>Compose & send</span></div></div>
      <div className="grid">
        <article><div className="cardhead"><span className="num">01</span><div><h2>Student list</h2><p>Excel file with name and email columns</p></div></div><label className="drop"><input type="file" accept=".xlsx,.xls,.csv" onChange={event => upload('sheet', event.target.files[0])}/><strong>Drop your Excel file here</strong><small>or click to browse · .xlsx, .xls, .csv</small></label>{students.length > 0 && <div className="imported"><span>✓</span><div><strong>{students.length} students ready</strong><small>{students.slice(0, 2).map(student => student.name).join(', ')}{students.length > 2 ? '…' : ''}</small></div></div>}</article>
        <article><div className="cardhead"><span className="num">02</span><div><h2>Certificate design</h2><p>Use a clean PNG or JPG with blank name and number areas</p></div></div><label className="drop template"><input type="file" accept="image/png,image/jpeg" onChange={event => upload('template', event.target.files[0])}/>{template ? <><img src={`${API}${template.url}`} /><strong>Template uploaded</strong><small>Names and RIF/2026/001-style numbers are added automatically</small></> : <><strong>Upload certificate template</strong><small>PNG or JPG · recommended 1600 × 1130 px</small></>}</label></article>
      </div>
      {template&&<article className="placement"><div className="cardhead"><span className="num">03</span><div><h2>Place and style text</h2><p>Select a field, adjust its appearance, then click its position on the certificate.</p></div></div><div className="placement-controls" role="group" aria-label="Text field to place"><button type="button" className={field==='name'?'field-button active':'field-button'} onClick={()=>setField('name')}>Recipient name</button><button type="button" className={field==='number'?'field-button active':'field-button'} onClick={()=>setField('number')}>Certificate number</button></div><div className="text-style"><div className={field==='name'?'style-panel selected':'style-panel'}><div className="style-title"><label htmlFor="name-size">Recipient name</label><output>{textStyle.nameSize}px</output></div><div className="style-inputs"><input id="name-size" aria-label="Recipient name size" type="range" min="10" max="120" value={textStyle.nameSize} onChange={e=>setTextStyle(s=>({...s,nameSize:e.target.value}))}/><label className="color-picker" title="Recipient name color"><span>Colour</span><input aria-label="Recipient name color" type="color" value={textStyle.nameColor} onChange={e=>setTextStyle(s=>({...s,nameColor:e.target.value}))}/></label></div></div><div className={field==='number'?'style-panel selected':'style-panel'}><div className="style-title"><label htmlFor="number-size">Certificate number</label><output>{textStyle.numberSize}px</output></div><div className="style-inputs"><input id="number-size" aria-label="Certificate number size" type="range" min="8" max="70" step=".5" value={textStyle.numberSize} onChange={e=>setTextStyle(s=>({...s,numberSize:e.target.value}))}/><label className="color-picker" title="Certificate number color"><span>Colour</span><input aria-label="Certificate number color" type="color" value={textStyle.numberColor} onChange={e=>setTextStyle(s=>({...s,numberColor:e.target.value}))}/></label></div></div></div><div className="placement-hint"><span>✦</span> Placing: <strong>{field==='name'?'recipient name':'certificate number'}</strong></div><div className="placement-canvas" onClick={place}><img src={`${API}${template.url}`} alt="Certificate template. Click to place the selected text."/>{namePlacement&&<span className="name-marker" style={{left:`${namePlacement.x}%`,top:`${namePlacement.y}%`,color:textStyle.nameColor,'--text-size':textStyle.nameSize}}><b>{students[0]?.name||'Name'}</b></span>}{numberPlacement&&<span className="number-marker" style={{left:`${numberPlacement.x}%`,top:`${numberPlacement.y}%`,color:textStyle.numberColor,'--text-size':textStyle.numberSize}}><b>RIF/2026/001</b></span>}</div></article>}
      <article className="compose"><div className="cardhead"><span className="num">03</span><div><h2>Personal note</h2><p>Use <code>{'{{name}}'}</code>, <code>{'{{course}}'}</code>, or any column heading from your Excel.</p></div></div><textarea value={message} onChange={event => setMessage(event.target.value)} /><div className="sendbar"><span>{status || 'Your delivery is waiting for a student list and certificate template.'}{previewUrl && <a className="preview-link" href={previewUrl} target="_blank" rel="noreferrer">Open preview</a>}</span><div><button className="secondary" disabled={!ready || busy} onClick={() => send('preview')}>Preview one</button><button disabled={!ready || busy} onClick={() => send('send')}>{busy ? 'Working…' : `Send to ${students.length || '—'} students`} <i>→</i></button></div></div></article>
    </section><footer>CertiFlow · Built for acknowledgements worth remembering</footer>
  </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
