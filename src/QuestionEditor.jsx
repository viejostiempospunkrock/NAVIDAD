import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, FileAudio, FileImage, Plus, Save, Trash2, Upload, Volume2 } from 'lucide-react';

const blankQuestion = () => ({
  id: crypto.randomUUID(),
  trivia: 'Trivia general',
  text: '',
  image: '',
  options: Array.from({ length: 4 }, () => ({ text: '', image: '', sound: '' })),
  correct: null,
  correctSound: '',
  tournamentSound: '',
  triviaMusic: ''
});

async function uploadFile(file) {
  const body = new FormData();
  body.append('file', file);
  const response = await fetch('/api/upload', { method: 'POST', body });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo subir el archivo.');
  return result.url;
}

function MediaPicker({ label, accept, value, onChange, icon: Icon }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setError('');
    try { onChange(await uploadFile(file)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); event.target.value = ''; }
  }
  return <div className="media-picker">
    <label className="media-pick-button"><Icon size={17}/><span>{busy ? 'Cargando archivo…' : label}</span><input type="file" accept={accept} onChange={handleFile} disabled={busy}/></label>
    {value && (accept.startsWith('image') ? <img className="media-thumb" src={value} alt="Vista previa"/> : <audio controls src={value}/>)}
    {error && <small className="editor-error">{error}</small>}
  </div>;
}

export default function QuestionEditor({ onClose }) {
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(blankQuestion);
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('Cargando tus preguntas…');
  const [loading, setLoading] = useState(true);
  const [libraryHome, setLibraryHome] = useState(true);
  const [selectedTrivia, setSelectedTrivia] = useState('');
  const steps = ['Tu pregunta', 'Las respuestas', 'Fotos y sonidos', 'Revisar y guardar'];

  useEffect(() => {
    fetch('/api/questions')
      .then(response => response.json())
      .then(data => { setQuestions(Array.isArray(data) ? data : []); setMessage(''); })
      .catch(() => setMessage('No se pudo conectar con el servidor local.'))
      .finally(() => setLoading(false));
  }, []);

  const completed = useMemo(() => [
    current.text.trim().length > 0,
    current.options.every(option => option.text.trim().length > 0) && current.correct !== null,
    true,
    current.text.trim().length > 0 && current.options.every(option => option.text.trim().length > 0) && current.correct !== null
  ], [current]);

  function updateOption(index, patch) {
    setCurrent(value => ({ ...value, options: value.options.map((option, i) => i === index ? { ...option, ...patch } : option) }));
    setSaved(false);
  }
  function startNew(triviaName) { setCurrent({...blankQuestion(),trivia:triviaName||'Trivia general'}); setEditingId(null); setStep(0); setSaved(false); setLibraryHome(false); }
  function editQuestion(question) { setSelectedTrivia(question.trivia || 'Trivia general'); const groupSound=questions.find(item=>item.trivia===(question.trivia||'Trivia general')&&item.tournamentSound)?.tournamentSound||''; const groupMusic=questions.find(item=>item.trivia===(question.trivia||'Trivia general')&&item.triviaMusic)?.triviaMusic||''; setCurrent({ ...blankQuestion(), ...question, trivia: question.trivia || 'Trivia general', tournamentSound:question.tournamentSound||groupSound, triviaMusic:question.triviaMusic||groupMusic }); setEditingId(question.id); setStep(0); setSaved(false); setLibraryHome(false); }
  async function saveQuestion() {
    if (!completed[3]) { setStep(1); return; }
    const inheritedSound = questions.find(item => item.trivia === current.trivia && item.tournamentSound)?.tournamentSound || '';
    const triviaSound = current.tournamentSound || inheritedSound;
    const inheritedMusic = questions.find(item => item.trivia === current.trivia && item.triviaMusic)?.triviaMusic || '';
    const triviaMusic = current.triviaMusic || inheritedMusic;
    const normalizedCurrent = {...current, tournamentSound: triviaSound, triviaMusic};
    const base = editingId ? questions.map(item => item.id === editingId ? normalizedCurrent : item) : [...questions, normalizedCurrent];
    const next = base.map(item => item.trivia === current.trivia ? {...item,tournamentSound:triviaSound,triviaMusic} : item);
    const response = await fetch('/api/questions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questions: next })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo guardar.');
    setQuestions(next); setCurrent(normalizedCurrent); setEditingId(current.id); setSaved(true); setMessage('Pregunta guardada en esta computadora.');
  }
  function removeQuestion(id) {
    const next = questions.filter(item => item.id !== id);
    fetch('/api/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questions: next }) })
      .then(response => { if (!response.ok) throw new Error(); setQuestions(next); if (editingId === id) startNew(); })
      .catch(() => setMessage('No se pudo eliminar la pregunta.'));
  }

  return <section className="editor-wrap">
    <div className="editor-heading"><div><span className="muted-label">TALLER DE CONTENIDO</span><h1>Crear tu trivia</h1><p>Te guiamos paso a paso. Podés guardar y volver a editar cuando quieras.</p></div><button className="editor-back" onClick={()=>libraryHome?(selectedTrivia?setSelectedTrivia(''):onClose()):setLibraryHome(true)}><ArrowLeft size={17}/> {libraryHome?"Volver al juego":"Volver a trivias"}</button></div>
    {libraryHome ? <div className="trivia-library-home">
      <div className="trivia-library-heading"><div><span className="muted-label">BIBLIOTECA</span><h2>{selectedTrivia||'Mis trivias'}</h2><p>{selectedTrivia?'Elegí una pregunta para editar o agregá una nueva.':'Entrá a una trivia por su nombre para ver y editar sus preguntas.'}</p></div><button className="primary-button" onClick={()=>startNew(selectedTrivia||'Nueva trivia')}><Plus size={17}/> {selectedTrivia?'AGREGAR PREGUNTA':'CREAR NUEVA TRIVIA'}</button></div>
      {loading && <p className="editor-muted">Cargando tus trivias…</p>}
      {!loading && questions.length===0 && <div className="trivia-empty">Todavía no hay trivias guardadas. Creá la primera para empezar.</div>}
      {!selectedTrivia ? <div className="trivia-library-grid">{Object.entries(questions.reduce((acc,q)=>{const key=q.trivia||'Trivia general';(acc[key] ||= []).push(q);return acc;},{})).map(([group,items])=><button className="trivia-library-card trivia-name-card" key={group} onClick={()=>setSelectedTrivia(group)}><div className="trivia-library-card-head"><span>🎄</span><div><h3>{group}</h3><small>{items.length} {items.length===1?'pregunta':'preguntas'}</small></div></div><strong>ENTRAR A LA TRIVIA <ArrowRight size={15}/></strong></button>)}</div> : <div className="trivia-question-list"><button className="editor-secondary" onClick={()=>setSelectedTrivia('')}><ArrowLeft size={15}/> VOLVER A MIS TRIVIAS</button>{questions.filter(q=>(q.trivia||'Trivia general')===selectedTrivia).map((q,i)=><button className="trivia-library-question" key={q.id} onClick={()=>editQuestion(q)}><span>{String(i+1).padStart(2,'0')}</span><strong>{q.text||'Pregunta sin título'}</strong><ArrowRight size={15}/></button>)}</div>}
    </div> : <div className="editor-layout">
      <aside className="editor-library">
        <div className="library-title"><strong>Mis preguntas</strong><button onClick={startNew}><Plus size={16}/> Nueva</button></div>
        {loading && <p className="editor-muted">Cargando…</p>}
        {!loading && questions.length === 0 && <p className="editor-muted">Todavía no guardaste preguntas.</p>}
        {questions.map((question, index) => <div className={'library-item '+(editingId===question.id?'active':'')} key={question.id}><button className="library-open" onClick={()=>editQuestion(question)}><small>PREGUNTA {String(index+1).padStart(2,'0')}</small><span>{question.text || 'Sin título'}</span></button><button className="delete-question" title="Eliminar" onClick={()=>removeQuestion(question.id)}><Trash2 size={15}/></button></div>)}
        <div className="library-tip">Tus preguntas y archivos quedan guardados dentro de la carpeta de NAVIDAD.</div>
      </aside>
      <div className="editor-main">
        <div className="editor-steps">{steps.map((label,index)=><button key={label} className={step===index?'active':step>index?'done':''} onClick={()=>setStep(index)}><span>{index<step?<Check size={13}/>:index+1}</span>{label}</button>)}</div>
        <div className="editor-card">
          <div className="editor-card-top"><span>PASO {step+1} DE 4</span><span>{editingId?'EDITANDO PREGUNTA':'NUEVA PREGUNTA'}</span></div>
          {step===0 && <div className="editor-step-content"><h2>¿Qué querés preguntar?</h2><p>Escribí la pregunta como querés que aparezca en pantalla durante el juego.</p><label className="editor-label">NOMBRE DE LA TRIVIA</label><input className="trivia-name-input" value={current.trivia||'Trivia general'} onChange={event=>setCurrent(value=>({...value,trivia:event.target.value}))} placeholder="Ej. Navidad, Música, Familia…"/><label className="editor-label">TU PREGUNTA</label><textarea className="question-textarea" rows="3" value={current.text} onChange={event=>{setCurrent(value=>({...value,text:event.target.value}));setSaved(false);}} placeholder="Poné tu pregunta acá…"/><label className="editor-label">FOTO DE LA PREGUNTA (OPCIONAL)</label><MediaPicker label="Subir foto de la pregunta" accept="image/*" value={current.image} onChange={image=>setCurrent(value=>({...value,image}))} icon={FileImage}/></div>}
          {step===1 && <div className="editor-step-content"><h2>Ahora cargá las cuatro respuestas</h2><p>Escribí las opciones y marcá con una tilde la que sea correcta. Solo puede haber una.</p><div className="answer-editor-list">{current.options.map((option,index)=><div className={'answer-editor '+(current.correct===index?'is-correct':'')} key={index}><span className="editor-letter">{String.fromCharCode(65+index)}</span><input value={option.text} onChange={event=>updateOption(index,{text:event.target.value})} placeholder={'Escribí la respuesta '+String.fromCharCode(65+index)}/><label className="correct-check"><input type="radio" name="correct-answer" checked={current.correct===index} onChange={()=>{setCurrent(value=>({...value,correct:index}));setSaved(false);}}/><span><Check size={14}/></span> Correcta</label></div>)}</div>{current.correct===null&&<small className="editor-hint">Todavía no marcaste la respuesta correcta.</small>}</div>}
          {step===2 && <div className="editor-step-content"><h2>Sumale imágenes y sonidos</h2><p>Cada respuesta puede tener su propia foto y su propio sonido. La respuesta correcta también tendrá un sonido especial.</p><div className="media-question-row"><strong>Foto de la pregunta</strong><MediaPicker label="Agregar / cambiar foto" accept="image/*" value={current.image} onChange={image=>setCurrent(value=>({...value,image}))} icon={FileImage}/></div><div className="answer-media-grid">{current.options.map((option,index)=><div className={'answer-media-card '+(current.correct===index?'is-correct':'')} key={index}><div className="answer-media-title"><b>{String.fromCharCode(65+index)}</b><span>{option.text||'Respuesta sin texto'}</span>{current.correct===index&&<em>✓ CORRECTA</em>}</div><label className="editor-label">IMAGEN DE ESTA RESPUESTA</label><MediaPicker label="Subir imagen" accept="image/*" value={option.image} onChange={image=>updateOption(index,{image})} icon={FileImage}/><label className="editor-label">SONIDO AL REVELAR</label><MediaPicker label="Subir sonido" accept="audio/*" value={option.sound} onChange={sound=>updateOption(index,{sound})} icon={FileAudio}/></div>)}</div><div className="correct-sound-panel"><div><strong><Volume2 size={17}/> Sonido especial de la respuesta correcta</strong><p>Se reproduce cuando se revela cuál era la opción correcta.</p></div><MediaPicker label="Subir sonido correcto" accept="audio/*" value={current.correctSound} onChange={correctSound=>setCurrent(value=>({...value,correctSound}))} icon={FileAudio}/></div><div className="trivia-tournament-sound"><strong>Sonido de la tabla del campeonato</strong><p>Este audio se reproduce al mostrar el ranking de esta trivia.</p><MediaPicker label="Subir sonido del campeonato" accept="audio/*" value={current.tournamentSound} onChange={tournamentSound=>setCurrent(value=>({...value,tournamentSound}))} icon={FileAudio}/></div><div className="trivia-tournament-sound trivia-background-music"><strong>🎵 Música de fondo de toda la trivia</strong><p>Se reproduce suavemente durante las rondas de esta categoría, desde la selección hasta el puntaje.</p><MediaPicker label="Subir música de la trivia" accept="audio/*" value={current.triviaMusic} onChange={triviaMusic=>{setCurrent(value=>({...value,triviaMusic}));setSaved(false);}} icon={FileAudio}/></div></div>}
          {step===3 && <div className="editor-step-content"><h2>Revisá tu pregunta</h2><p>Así quedará guardada para usarla en la partida.</p><div className="question-preview">{current.image&&<img src={current.image} alt="Pregunta"/>}<h3>{current.text||'Tu pregunta aparecerá acá'}</h3><div className="preview-options">{current.options.map((option,index)=><div className={current.correct===index?'preview-correct':''} key={index}><b>{String.fromCharCode(65+index)}</b>{option.image&&<img src={option.image} alt=""/>}<span>{option.text||'Respuesta pendiente'}</span>{current.correct===index&&<Check size={17}/>}</div>)}</div></div><div className="save-message">{saved?'✓ Guardada en esta computadora.':message}</div></div>}
          <div className="editor-navigation"><button className="editor-secondary" onClick={()=>step===0?startNew():setStep(value=>Math.max(0,value-1))}>{step===0?'Limpiar':'Atrás'}</button><div>{step<3?<button className="primary-button" disabled={step===0?!current.text.trim():step===1&&!completed[1]} onClick={()=>setStep(value=>Math.min(3,value+1))}>Siguiente paso <ArrowRight size={17}/></button>:<button className="primary-button" onClick={()=>saveQuestion().catch(error=>setMessage(error.message))}><Save size={17}/> Guardar pregunta</button>}</div></div>
        </div>
        <div className="editor-footnote">TIP: podés crear todas las preguntas que quieras y después elegir cuáles usar en cada partida.</div>
      </div>
    </div>}
  </section>;
}
