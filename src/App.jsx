import { useEffect, useMemo, useRef, useState } from 'react';
import QuestionEditor from './QuestionEditor.jsx';
import { ArrowRight, Check, Clock3, Crown, Gamepad2, Headphones, LockKeyhole, Music2, QrCode, Settings2, Sparkles, Trophy, Users, Volume2, VolumeX, Wifi } from 'lucide-react';

const QUESTION = { text: '¿Cuál de estas opciones elegiría la familia para unas vacaciones?', options: ['La montaña', 'La playa', 'Un viaje por ruta', 'Quedarse en casa'], correct: 1 };
const PLAYERS = [
  { name: 'María', avatar: '👩🏻', answer: 1, points: 900 },
  { name: 'Carlos', avatar: '🧔🏻', answer: 0, points: 700 },
  { name: 'Sofi', avatar: '👧🏻', answer: 1, points: 1100 },
  { name: 'Tomi', avatar: '🧑🏻', answer: 3, points: 500 }
];
const AVATARS = ['😀','😎','🤠','🥳','🦊','🐼','🐸','🦄','👑','🎅','👩🏻','🧔🏻'];

function playTone(frequency = 660, duration = 0.16, type = 'sine') {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(); oscillator.stop(context.currentTime + duration + 0.02);
    oscillator.onended = () => context.close();
  } catch { /* El navegador puede bloquear audio antes de una interacción. */ }
}

export default function App() {
  const [mode, setMode] = useState('host');
  const [showEditor, setShowEditor] = useState(false);
  const [stage, setStage] = useState('welcome');
  const [questionNumber, setQuestionNumber] = useState(1);
  const [secondsSetting, setSecondsSetting] = useState(30);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [timerRunning, setTimerRunning] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [playerAvatar, setPlayerAvatar] = useState('🎅');
  const [chosenAnswer, setChosenAnswer] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [answersReceived] = useState(4);
  const revealTimer = useRef(null);

  const answerCounts = useMemo(() => QUESTION.options.map((_, index) => PLAYERS.filter(player => player.answer === index).length), []);

  useEffect(() => {
    if (!timerRunning || stage !== 'question') return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      if (soundOn) playTone(220, 0.65, 'triangle');
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [timerRunning, secondsLeft, stage, soundOn]);

  useEffect(() => {
    if (stage !== 'reveal' || revealedCount >= 4) return;
    revealTimer.current = window.setTimeout(() => {
      setRevealedCount(value => value + 1);
      if (soundOn) playTone(520 + revealedCount * 90, 0.18, 'triangle');
    }, 5000);
    return () => window.clearTimeout(revealTimer.current);
  }, [stage, revealedCount, soundOn]);

  function beginQuestion(nextNumber = questionNumber) {
    setQuestionNumber(nextNumber);
    setSecondsLeft(secondsSetting);
    setRevealedCount(0);
    setChosenAnswer(null);
    setSubmitted(false);
    setTimerRunning(true);
    setStage('question');
    if (soundOn) playTone(740, 0.2);
  }
  function startReveal() { setRevealedCount(1); setStage('reveal'); if (soundOn) playTone(520, 0.18, 'triangle'); }
  function continueFromReveal() { setStage(questionNumber >= 10 ? 'final' : 'score'); }
  function nextQuestion() { beginQuestion(questionNumber + 1); }
  function resetGame() { setQuestionNumber(1); setStage('welcome'); setTimerRunning(false); setRevealedCount(0); setSecondsLeft(secondsSetting); }

  const progress = Math.round((questionNumber / 10) * 100);

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={event => event.preventDefault()}><span className="brand-mark"><Crown size={20}/></span><span><strong>TRIVIA</strong><small>NAVIDAD · EN VIVO</small></span></a>
      <div className="topbar-right"><button className="editor-open-button" onClick={() => setShowEditor(value => !value)}>{showEditor ? "VOLVER AL JUEGO" : "CREAR / EDITAR TRIVIA"}</button><span className="live-pill"><i/> MODO DEMOSTRACIÓN</span><button className="icon-button" onClick={() => setSoundOn(value => !value)} aria-label="Activar o silenciar efectos">{soundOn ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button><button className="icon-button" onClick={() => setMode(value => value === 'host' ? 'player' : 'host')} title="Cambiar vista"><Users size={18}/></button></div>
    </header>
    <main className="main-content">
      {showEditor ? <QuestionEditor onClose={() => setShowEditor(false)} /> : mode === 'host' ? <>
        <div className="eyebrow"><span className="eyebrow-line"/> EL GRAN CONCURSO FAMILIAR <span className="eyebrow-line"/></div>
        <div className="host-heading"><div><span className="muted-label">PANEL DEL PRESENTADOR</span><h1>{stage === 'welcome' ? '¿Están preparados?' : stage === 'question' ? 'La pregunta' : stage === 'reveal' ? 'La revelación' : stage === 'score' ? 'Puntajes acumulados' : 'Tenemos un ganador'}</h1></div><div className="round-chip">RONDA <b>{String(questionNumber).padStart(2,'0')}</b><span>/ 10</span></div></div>
        <div className="progress-track"><span style={{width: progress + '%'}}/></div>

        {stage === 'welcome' && <section className="stage-card welcome-card"><div className="welcome-icon"><Trophy size={42}/></div><p className="gold-kicker">UNA NOCHE · DIEZ PREGUNTAS · UN CAMPEÓN</p><h2>Que comience<br/><em>el desafío.</em></h2><p className="stage-description">Los participantes se unirán desde sus celulares. Vos controlás cada momento desde esta pantalla.</p><div className="join-preview"><div className="qr-placeholder"><QrCode size={58}/><span>QR</span></div><div><strong>UNITE AL JUEGO</strong><p>Escaneá el código QR con tu celular.</p><small>El código real se habilitará al conectar la sala en vivo.</small></div></div><button className="primary-button" onClick={() => beginQuestion(1)}>COMENZAR CONCURSO <ArrowRight size={18}/></button></section>}

        {stage === 'question' && <section className="stage-card question-card"><div className="question-meta"><span><Sparkles size={15}/> PREGUNTA {String(questionNumber).padStart(2,'0')}</span><span><Users size={15}/> {answersReceived} RESPUESTAS RECIBIDAS</span></div><h2>{QUESTION.text}</h2><div className="timer-panel"><div className="timer-number"><Clock3 size={20}/><strong>{String(secondsLeft).padStart(2,'0')}</strong><small>SEGUNDOS</small></div><div className="timer-copy"><strong>{secondsLeft > 0 ? 'Tiempo para responder' : '¡Tiempo terminado!'}</strong><span>{secondsLeft > 0 ? 'Las respuestas se cerrarán automáticamente al llegar a cero.' : 'Las respuestas están cerradas. Cuando quieras, comenzá la revelación.'}</span></div><div className={'timer-ring ' + (secondsLeft <= 5 ? 'urgent' : '')}><span>{secondsLeft}</span></div></div><div className="answer-grid">{QUESTION.options.map((option,index)=><div className="answer-tile" key={option}><b>{String.fromCharCode(65+index)}</b><span>{option}</span></div>)}</div><div className="host-footer"><span className="waiting"><i/> {secondsLeft > 0 ? 'ESPERANDO PARTICIPANTES' : 'RONDA CERRADA'}</span><button className="primary-button" disabled={secondsLeft > 0} onClick={startReveal}>REVELAR RESPUESTAS <ArrowRight size={18}/></button></div><div className="settings-strip"><label><Settings2 size={15}/> TIEMPO POR PREGUNTA</label><select value={secondsSetting} onChange={event => {setSecondsSetting(Number(event.target.value)); if (!timerRunning) setSecondsLeft(Number(event.target.value));}}><option value="15">15 segundos</option><option value="20">20 segundos</option><option value="30">30 segundos</option><option value="45">45 segundos</option><option value="60">60 segundos</option></select></div></section>}

        {stage === 'reveal' && <section className="stage-card reveal-card"><div className="question-meta"><span><Sparkles size={15}/> REVELACIÓN DE RESPUESTAS</span><span>5 SEGUNDOS ENTRE OPCIONES</span></div><h2>¿Qué eligieron los participantes?</h2><p className="stage-description">Las opciones se revelan automáticamente cada cinco segundos. El presentador puede esperar todo lo que quiera al terminar.</p><div className="reveal-list">{QUESTION.options.map((option,index)=><div className={'reveal-row ' + (index < revealedCount ? 'revealed' : 'hidden-answer') + (index === QUESTION.correct && index < revealedCount ? ' correct-answer' : '')} key={option}><span className="answer-letter">{String.fromCharCode(65+index)}</span><span className="answer-name">{index < revealedCount ? option : 'Respuesta por revelar'}</span>{index < revealedCount && <span className="voter-count">{answerCounts[index]} VOTOS</span>}{index < revealedCount && <span className="voter-names">{PLAYERS.filter(player => player.answer === index).map(player => player.name).join(", ") || "Sin votos"}</span>}{index < revealedCount && index === QUESTION.correct && <span className="correct-tag"><Check size={14}/> CORRECTA</span>}{index >= revealedCount && <LockKeyhole size={17}/>}</div>)}</div><div className="reveal-status">{revealedCount < 4 ? 'REVELANDO ' + revealedCount + ' DE 4 · SIGUIENTE EN 5 SEGUNDOS' : 'LAS CUATRO RESPUESTAS FUERON REVELADAS'}</div><div className="host-footer"><span className="waiting"><i/> {revealedCount < 4 ? 'REVELACIÓN AUTOMÁTICA' : 'PRESENTADOR: CONTINUÁ CUANDO QUIERAS'}</span><button className="primary-button" disabled={revealedCount < 4} onClick={continueFromReveal}>VER PUNTAJES <ArrowRight size={18}/></button></div></section>}

        {stage === 'score' && <section className="stage-card score-card"><div className="question-meta"><span><Trophy size={15}/> TABLA DE POSICIONES</span><span>DESPUÉS DE LA RONDA {questionNumber}</span></div><h2>Así está el campeonato</h2><div className="leaderboard">{[...PLAYERS].sort((a,b)=>b.points-a.points).map((player,index)=><div className="leader-row" key={player.name}><span className="rank">{index+1}</span><span className="player-avatar">{player.avatar}</span><strong>{player.name}</strong><b>{player.points.toLocaleString('es-AR')} pts</b></div>)}</div><div className="host-footer"><span className="waiting"><i/> PUNTAJES DE DEMOSTRACIÓN</span><button className="primary-button" onClick={nextQuestion}>SIGUIENTE PREGUNTA <ArrowRight size={18}/></button></div></section>}

        {stage === 'final' && <section className="stage-card final-card"><div className="welcome-icon"><Crown size={42}/></div><p className="gold-kicker">FIN DEL CONCURSO</p><h2>¡Tenemos<br/><em>un campeón!</em></h2><div className="podium">{[...PLAYERS].sort((a,b)=>b.points-a.points).slice(0,3).map((player,index)=><div className={'podium-place place-'+(index+1)} key={player.name}><span>{index===0?'👑':index===1?'🥈':'🥉'}</span><strong>{player.name}</strong><small>{player.points.toLocaleString('es-AR')} pts</small><b>{index+1}°</b></div>)}</div><button className="primary-button" onClick={resetGame}>VOLVER AL INICIO <ArrowRight size={18}/></button></section>}
        <div className="bottom-note"><Wifi size={14}/> PANEL DEL PRESENTADOR · LA SALA EN VIVO SE CONECTARÁ EN LA PRÓXIMA ETAPA</div>
      </> : <section className="stage-card player-card"><div className="eyebrow"><span className="eyebrow-line"/> PARTICIPANTE <span className="eyebrow-line"/></div>{stage === 'welcome' ? <><div className="welcome-icon"><Gamepad2 size={40}/></div><h2>Sumate al<br/><em>concurso.</em></h2><label className="field-label">TU NOMBRE</label><input className="name-input" value={playerName} onChange={event=>setPlayerName(event.target.value)} placeholder="Escribí tu nombre"/><label className="field-label">ELEGÍ TU AVATAR</label><div className="avatar-grid">{AVATARS.map(avatar=><button key={avatar} className={'avatar-choice '+(avatar===playerAvatar?'selected':'')} onClick={()=>setPlayerAvatar(avatar)}>{avatar}</button>)}</div><button className="primary-button" disabled={!playerName.trim()} onClick={()=>setStage('question')}>UNIRME AL JUEGO <ArrowRight size={18}/></button></> : <><div className="player-avatar-large">{playerAvatar}</div><h2>¡Vamos, {playerName || 'participante'}!</h2><p className="stage-description">Esta es una vista de muestra. La conexión entre teléfonos y computadora se activará al configurar la sala en vivo.</p><div className="player-question">{QUESTION.text}</div><div className="player-options">{QUESTION.options.map((option,index)=><button key={option} disabled={submitted} className={'player-option '+(chosenAnswer===index?'chosen':'')} onClick={()=>setChosenAnswer(index)}><b>{String.fromCharCode(65+index)}</b>{option}</button>)}</div><button className="primary-button" disabled={chosenAnswer===null||submitted} onClick={()=>setSubmitted(true)}>{submitted?'RESPUESTA REGISTRADA':'ENVIAR RESPUESTA'} <Check size={18}/></button></>}</section>}
    </main>
    <footer className="footer"><span>TRIVIA NAVIDAD</span><span>UNA FAMILIA · UN DESAFÍO</span><button className="music-toggle" disabled title="La música de fondo se incorpora en la etapa de audio"><Headphones size={15}/> MÚSICA · PRÓXIMAMENTE</button></footer>
  </div>;
}