import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileAudio, FileImage, Plus, Save, Trash2, Volume2 } from 'lucide-react';

const blankQuestion = (trivia = 'Trivia general', questionNumber = 1, triviaImage = '') => ({
  id: crypto.randomUUID(), trivia, questionNumber, triviaImage,
  text: '', image: '',
  options: Array.from({ length: 4 }, () => ({ text: '', image: '', sound: '' })),
  correct: null, correctSound: '', tournamentSound: '', triviaMusic: ''
});
const tenQuestions = (name, image = '') => Array.from({ length: 10 }, (_, index) => blankQuestion(name, index + 1, image));

function isVideoMedia(value=''){return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(String(value));}

async function uploadFile(file) {
  const body = new FormData(); body.append('file', file);
  const response = await fetch('/api/upload', { method: 'POST', body });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo subir el archivo.');
  return result.url;
}

function MediaPicker({ label, accept, value, onChange, icon: Icon }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function handleFile(event) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setError('');
    try { onChange(await uploadFile(file)); } catch (err) { setError(err.message); }
    finally { setBusy(false); event.target.value = ''; }
  }
  return <div className="media-picker">
    <label className="media-pick-button"><Icon size={17}/><span>{busy ? 'Cargando archivo…' : label}</span><input type="file" accept={accept} onChange={handleFile} disabled={busy}/></label>
    {value && (accept.includes('video') ? (isVideoMedia(value) ? <video className="media-thumb" src={value} controls/> : <img className="media-thumb" src={value} alt="Vista previa"/>) : accept.startsWith('image') ? <img className="media-thumb" src={value} alt="Vista previa"/> : <audio controls src={value}/>)}
    {error && <small className="editor-error">{error}</small>}
  </div>;
}

export default function QuestionEditor({ onClose }) {
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(blankQuestion());
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('Cargando tus trivias…');
  const [loading, setLoading] = useState(true);
  const [libraryHome, setLibraryHome] = useState(true);
  const [selectedTrivia, setSelectedTrivia] = useState('');
  const [newTriviaName, setNewTriviaName] = useState('');
  const [savingTriviaImage, setSavingTriviaImage] = useState(false);
  const steps = ['Tu pregunta', 'Las respuestas', 'Fotos y sonidos', 'Revisar y guardar'];

  useEffect(() => {
    fetch('/api/questions').then(response => response.json())
      .then(data => {
        const source = Array.isArray(data) ? data : [];
        const grouped = new Map();
        source.forEach(question => { const name = question.trivia || 'Trivia general'; if (!grouped.has(name)) grouped.set(name, []); grouped.get(name).push(question); });
        const normalized = [...grouped.entries()].flatMap(([name, items]) => {
          items.sort((a, b) => (a.questionNumber || 0) - (b.questionNumber || 0));
          const numbered = items.map((item, index) => ({ ...item, questionNumber: item.questionNumber || index + 1 }));
          return [...numbered, ...Array.from({ length: Math.max(0, 10 - numbered.length) }, (_, index) => blankQuestion(name, numbered.length + index + 1, numbered.find(item => item.triviaImage)?.triviaImage || ''))];
        });
        setQuestions(normalized); setMessage('');
      })
      .catch(() => setMessage('No se pudo conectar con el servidor local.'))
      .finally(() => setLoading(false));
  }, []);

  const selectedQuestions = useMemo(() => questions
    .filter(q => (q.trivia || 'Trivia general') === selectedTrivia)
    .sort((a, b) => (a.questionNumber || 0) - (b.questionNumber || 0)), [questions, selectedTrivia]);
  const triviaImage = selectedQuestions.find(q => q.triviaImage)?.triviaImage || '';
  const completed = useMemo(() => [
    current.text.trim().length > 0,
    current.options.every(option => option.text.trim().length > 0) && current.correct !== null,
    true,
    current.text.trim().length > 0 && current.options.every(option => option.text.trim().length > 0) && current.correct !== null
  ], [current]);

  async function persist(next) {
    const response = await fetch('/api/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questions: next }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo guardar.');
    setQuestions(next);
  }
  function updateOption(index, patch) {
    setCurrent(value => ({ ...value, options: value.options.map((option, i) => i === index ? { ...option, ...patch } : option) }));
    setSaved(false);
  }
  async function createTrivia() {
    const name = newTriviaName.trim();
    if (!name) { setMessage('Escribí un nombre para la trivia.'); return; }
    if (questions.some(q => (q.trivia || 'Trivia general').toLowerCase() === name.toLowerCase())) { setMessage('Ya existe una trivia con ese nombre.'); return; }
    try {
      const next = [...questions, ...tenQuestions(name)];
      await persist(next); setNewTriviaName(''); setMessage('');
      setSelectedTrivia(name); setLibraryHome(true);
    } catch (error) { setMessage(error.message); }
  }
  function editQuestion(question) {
    const group = questions.filter(item => item.trivia === question.trivia);
    const groupSound = group.find(item => item.tournamentSound)?.tournamentSound || '';
    const groupMusic = group.find(item => item.triviaMusic)?.triviaMusic || '';
    setCurrent({ ...blankQuestion(question.trivia, question.questionNumber || (group.indexOf(question) + 1), question.triviaImage || ''), ...question,
      tournamentSound: question.tournamentSound || groupSound, triviaMusic: question.triviaMusic || groupMusic });
    setEditingId(question.id); setStep(0); setSaved(false); setLibraryHome(false);
  }
  async function saveQuestion() {
    if (!completed[3]) { setStep(1); return; }
    const inheritedSound = questions.find(item => item.trivia === current.trivia && item.tournamentSound)?.tournamentSound || '';
    const inheritedMusic = questions.find(item => item.trivia === current.trivia && item.triviaMusic)?.triviaMusic || '';
    const triviaSound = current.tournamentSound || inheritedSound;
    const triviaMusic = current.triviaMusic || inheritedMusic;
    const normalizedCurrent = { ...current, tournamentSound: triviaSound, triviaMusic };
    const base = questions.map(item => item.id === editingId ? normalizedCurrent : item);
    const next = base.map(item => item.trivia === current.trivia ? { ...item, tournamentSound: triviaSound, triviaMusic } : item);
    await persist(next); setCurrent(normalizedCurrent); setEditingId(current.id); setSaved(true); setMessage('Pregunta guardada en esta computadora.');
  }
  async function saveTriviaImage(image) {
    setSavingTriviaImage(true);
    try { const next = questions.map(item => (item.trivia || 'Trivia general') === selectedTrivia ? { ...item, triviaImage: image } : item); await persist(next); setMessage('Imagen de la trivia guardada.'); }
    catch (error) { setMessage(error.message); }
    finally { setSavingTriviaImage(false); }
  }
  function removeQuestion(id) {
    const next = questions.filter(item => item.id !== id);
    persist(next).then(() => { if (editingId === id) { setEditingId(null); setLibraryHome(true); } })
      .catch(error => setMessage(error.message));
  }

  return <section className="editor-wrap">
    <div className="editor-heading"><div><span className="muted-label">TALLER DE CONTENIDO</span><h1>Crear tu trivia</h1><p>Primero poné el nombre. Después completá las diez preguntas.</p></div><button className="editor-back" onClick={() => libraryHome ? (selectedTrivia ? setSelectedTrivia('') : onClose()) : setLibraryHome(true)}><ArrowLeft size={17}/> {libraryHome ? 'Volver al juego' : 'Volver a trivias'}</button></div>
    {libraryHome ? <div className="trivia-library-home">
      <div className="trivia-library-heading"><div><span className="muted-label">BIBLIOTECA</span><h2>{selectedTrivia || 'Mis trivias'}</h2><p>{selectedTrivia ? 'Editá la imagen general y entrá a cada pregunta.' : 'Cada trivia nueva se crea con diez preguntas listas para completar.'}</p></div></div>
      {!selectedTrivia && <div className="trivia-create-panel"><label className="editor-label" htmlFor="new-trivia-name">NOMBRE DE LA NUEVA TRIVIA</label><div className="trivia-create-row"><input id="new-trivia-name" className="trivia-name-input" value={newTriviaName} onChange={event => setNewTriviaName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') createTrivia(); }} placeholder="Ej. Navidad, Música, Familia…"/><button className="primary-button" onClick={createTrivia}><Plus size={17}/> CREAR TRIVIA</button></div></div>}
      {loading && <p className="editor-muted">Cargando tus trivias…</p>}
      {!loading && questions.length === 0 && <div className="trivia-empty">Todavía no hay trivias guardadas. Escribí un nombre para crear la primera.</div>}
      {!selectedTrivia ? <div className="trivia-library-grid">{Object.entries(questions.reduce((acc, q) => { const key = q.trivia || 'Trivia general'; (acc[key] ||= []).push(q); return acc; }, {})).map(([group, items]) => <button className="trivia-library-card trivia-name-card" key={group} onClick={() => setSelectedTrivia(group)}><div className="trivia-library-card-head">{items.find(q => q.triviaImage)?.triviaImage ? <img src={items.find(q => q.triviaImage).triviaImage} alt=""/> : <span>🎄</span>}<div><h3>{group}</h3><small>{items.filter(q => q.text?.trim()).length} de 10 preguntas completas</small></div></div><strong>EDITAR TRIVIA <ArrowRight size={15}/></strong></button>)}</div> : <div className="trivia-detail-editor">
        <div className="trivia-cover-editor"><div><strong>IMAGEN DE LA TRIVIA</strong><p>Esta imagen identifica la categoría completa.</p></div><MediaPicker label={savingTriviaImage ? 'Guardando…' : 'Subir / cambiar imagen'} accept="image/*" value={triviaImage} onChange={saveTriviaImage} icon={FileImage}/></div>
        <div className="trivia-question-list"><div className="trivia-list-heading"><strong>LAS 10 PREGUNTAS</strong><small>{selectedQuestions.filter(q => q.text?.trim()).length}/10 COMPLETAS</small></div>
          {Array.from({ length: 10 }, (_, index) => {
            const q = selectedQuestions.find(item => (item.questionNumber || 0) === index + 1) || selectedQuestions[index];
            return <div className="trivia-question-row" key={q?.id || selectedTrivia + '-' + index}>
              <button className="trivia-library-question" onClick={() => q && editQuestion(q)}><span>{String(index + 1).padStart(2, '0')}</span><strong>{q?.text?.trim() || 'Pregunta ' + (index + 1) + ' · Sin completar'}</strong><small>{q?.text?.trim() ? 'EDITAR' : 'PENDIENTE'}</small><ArrowRight size={15}/></button>
              {q && <button className="delete-question" title="Eliminar pregunta" onClick={() => removeQuestion(q.id)}><Trash2 size={15}/></button>}
            </div>;
          })}
        </div>
      </div>}
      {message && !loading && <p className="save-message">{message}</p>}
    </div> : <div className="editor-layout">
      <aside className="editor-library">
        <div className="library-title"><strong>{selectedTrivia}</strong><button onClick={() => setLibraryHome(true)}><ArrowLeft size={15}/> Trivia</button></div>
        <div className="library-tip">Estás editando la pregunta {current.questionNumber} de 10.</div>
        {selectedQuestions.map((question, index) => <div className={'library-item ' + (editingId === question.id ? 'active' : '')} key={question.id}><button className="library-open" onClick={() => editQuestion(question)}><small>PREGUNTA {String(question.questionNumber || index + 1).padStart(2, '0')}</small><span>{question.text || 'Sin completar'}</span></button><span className="question-slot-status">{question.text?.trim() ? 'CARGADA' : 'PENDIENTE'}</span></div>)}
      </aside>
      <div className="editor-main">
        <div className="editor-steps">{steps.map((label, index) => <button key={label} className={step === index ? 'active' : step > index ? 'done' : ''} onClick={() => setStep(index)}><span>{index < step ? <Check size={13}/> : index + 1}</span>{label}</button>)}</div>
        <div className="editor-card">
          <div className="editor-card-top"><span>PASO {step + 1} DE 4</span><span>TRIVIA: {selectedTrivia} · PREGUNTA {current.questionNumber}/10</span></div>
          {step === 0 && <div className="editor-step-content"><h2>Pregunta {current.questionNumber}</h2><p>Escribí el texto y, si querés, agregá una imagen para esta pregunta.</p><label className="editor-label">TU PREGUNTA</label><textarea className="question-textarea" rows="3" value={current.text} onChange={event => { setCurrent(value => ({ ...value, text: event.target.value })); setSaved(false); }} placeholder="Poné tu pregunta acá…"/><label className="editor-label">FOTO DE ESTA PREGUNTA (OPCIONAL)</label><MediaPicker label="Subir foto de la pregunta" accept="image/*" value={current.image} onChange={image => setCurrent(value => ({ ...value, image }))} icon={FileImage}/></div>}
          {step === 1 && <div className="editor-step-content"><h2>Las cuatro respuestas</h2><p>Escribí las opciones y marcá con una tilde la que sea correcta.</p><div className="answer-editor-list">{current.options.map((option, index) => <div className={'answer-editor ' + (current.correct === index ? 'is-correct' : '')} key={index}><span className="editor-letter">{String.fromCharCode(65 + index)}</span><input value={option.text} onChange={event => updateOption(index, { text: event.target.value })} placeholder={'Escribí la respuesta ' + String.fromCharCode(65 + index)}/><label className="correct-check"><input type="radio" name="correct-answer" checked={current.correct === index} onChange={() => { setCurrent(value => ({ ...value, correct: index })); setSaved(false); }}/><span><Check size={14}/></span> Correcta</label></div>)}</div>{current.correct === null && <small className="editor-hint">Todavía no marcaste la respuesta correcta.</small>}</div>}
          {step === 2 && <div className="editor-step-content"><h2>Fotos y sonidos</h2><p>Podés sumar imágenes y sonidos a cada respuesta.</p><div className="media-question-row"><strong>Foto de la pregunta</strong><MediaPicker label="Agregar / cambiar foto" accept="image/*" value={current.image} onChange={image => setCurrent(value => ({ ...value, image }))} icon={FileImage}/></div><div className="answer-media-grid">{current.options.map((option, index) => <div className={'answer-media-card ' + (current.correct === index ? 'is-correct' : '')} key={index}><div className="answer-media-title"><b>{String.fromCharCode(65 + index)}</b><span>{option.text || 'Respuesta sin texto'}</span>{current.correct === index && <em>✓ CORRECTA</em>}</div><label className="editor-label">IMAGEN O VIDEO DE ESTA RESPUESTA</label><MediaPicker label="Subir imagen o video" accept="image/*,video/mp4,video/webm,video/ogg" value={option.image} onChange={image => updateOption(index, { image })} icon={FileImage}/><label className="editor-label">SONIDO AL REVELAR</label><MediaPicker label="Subir sonido" accept="audio/*" value={option.sound} onChange={sound => updateOption(index, { sound })} icon={FileAudio}/></div>)}</div><div className="correct-sound-panel"><div><strong><Volume2 size={17}/> Sonido especial de la respuesta correcta</strong><p>Se reproduce cuando se revela cuál era la opción correcta.</p></div><MediaPicker label="Subir sonido correcto" accept="audio/*" value={current.correctSound} onChange={correctSound => setCurrent(value => ({ ...value, correctSound }))} icon={FileAudio}/></div><div className="trivia-tournament-sound"><strong>Sonido de la tabla del campeonato</strong><p>Se reproduce al mostrar el ranking de esta trivia.</p><MediaPicker label="Subir sonido del campeonato" accept="audio/*" value={current.tournamentSound} onChange={tournamentSound => setCurrent(value => ({ ...value, tournamentSound }))} icon={FileAudio}/></div><div className="trivia-tournament-sound trivia-background-music"><strong>🎵 Música de fondo de toda la trivia</strong><p>Se reproduce suavemente durante las rondas de esta categoría.</p><MediaPicker label="Subir música de la trivia" accept="audio/*" value={current.triviaMusic} onChange={triviaMusic => setCurrent(value => ({ ...value, triviaMusic }))} icon={FileAudio}/></div></div>}
          {step === 3 && <div className="editor-step-content"><h2>Revisá la pregunta {current.questionNumber}</h2><p>Así quedará guardada en la trivia {selectedTrivia}.</p><div className="question-preview">{current.image && <img src={current.image} alt="Pregunta"/>}<h3>{current.text || 'Tu pregunta aparecerá acá'}</h3><div className="preview-options">{current.options.map((option, index) => <div className={current.correct === index ? 'preview-correct' : ''} key={index}><b>{String.fromCharCode(65 + index)}</b>{option.image && (isVideoMedia(option.image) ? <video src={option.image} controls muted/> : <img src={option.image} alt=""/>)}<span>{option.text || 'Respuesta pendiente'}</span>{current.correct === index && <Check size={17}/>}</div>)}</div></div><div className="save-message">{saved ? '✓ Guardada en esta computadora.' : message}</div></div>}
          <div className="editor-navigation"><button className="editor-secondary" onClick={() => step === 0 ? setLibraryHome(true) : setStep(value => Math.max(0, value - 1))}>{step === 0 ? 'Volver a las 10 preguntas' : 'Atrás'}</button><div>{step < 3 ? <button className="primary-button" disabled={step === 0 ? !current.text.trim() : step === 1 && !completed[1]} onClick={() => setStep(value => Math.min(3, value + 1))}>Siguiente paso <ArrowRight size={17}/></button> : <button className="primary-button" onClick={() => saveQuestion().catch(error => setMessage(error.message))}><Save size={17}/> Guardar pregunta</button>}</div></div>
        </div>
        <div className="editor-footnote">Cada trivia tiene diez preguntas. Las preguntas incompletas no aparecen en la partida.</div>
      </div>
    </div>}
  </section>;
}
