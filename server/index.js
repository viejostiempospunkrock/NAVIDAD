import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs';
import multer from 'multer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const dataDir = process.env.NAVIDAD_DATA_DIR || path.join(rootDir, 'data');
const mediaDir = path.join(dataDir, 'media');
const escenasVideoDir = path.join(mediaDir, 'ESCENAS', '01_VIDEOS');
const multimediaDir = path.join(rootDir, 'MULTIMEDIA_SE_RE_PICO');
const triviaMedia = {
  'Videojuegos': { folder: 'VIDEOJUEGOS', cover: 'videojuegos.png', imagePrefix: 'pregunta', imageSeparator: '-', audioPrefix: 'pregunta', audioUpper: false },
  'Cultura pop, juguetes y dibujos': { folder: 'CULTURA_POP_JUGUETES_DIBUJOS', cover: 'portadapop.jpg', imagePrefix: 'pop', imageSeparator: '', audioPrefix: 'cultura', audioUpper: false },
  'Cine y series': { folder: 'CINE_Y_SERIES', cover: 'cine.jpg', imagePrefix: 'cine', imageSeparator: '', audioPrefix: 'CINE', audioUpper: true },
  'Comida y curiosidades': { folder: 'COMIDA_Y_CURIOSIDADES', cover: 'COMIDA.jpg', imagePrefix: 'comida', imageSeparator: '', audioPrefix: 'comida', audioUpper: false }
};
function multimediaUrl(relativePath) {
  return fs.existsSync(path.join(multimediaDir, relativePath)) ? '/multimedia/' + relativePath.split(path.sep).join('/') : '';
}
function attachTriviaMedia(questions) {
  if (!Array.isArray(questions)) return [];
  return questions.map((question, index) => {
    const config = triviaMedia[question.trivia];
    if (!config) return question;
    const number = String(question.questionNumber || index + 1).padStart(2, '0');
    const folder = config.folder;
    const cover = multimediaUrl(path.join(folder, '00_PORTADA', config.cover));
    const jpgName = config.imagePrefix + config.imageSeparator + number + '.jpg';
    const pngName = config.imagePrefix + config.imageSeparator + number + '.png';
    const image = multimediaUrl(path.join(folder, '01_PREGUNTAS', jpgName)) || multimediaUrl(path.join(folder, '01_PREGUNTAS', pngName));
    const audioName = config.audioPrefix + number + '.mp3';
    const questionAudio = multimediaUrl(path.join(folder, '05_SONIDO_PREGUNTAS', audioName));
    return {
      ...question,
      triviaImage: question.triviaImage || cover,
      image: question.image || image,
      questionAudio: question.questionAudio || question.audio || questionAudio
    };
  });
}
fs.mkdirSync(mediaDir, { recursive: true });
fs.mkdirSync(escenasVideoDir, { recursive: true });
const escenasReadme = path.join(escenasVideoDir, 'LEEME.txt');
if (!fs.existsSync(escenasReadme)) {
  fs.writeFileSync(escenasReadme, 'VIDEOS DE LA TRIVIA ESCENAS\\r\\n\\r\\nCopiá acá los 8 videos con estos nombres exactos:\\r\\nescena01.mp4\\nescena02.mp4\\nescena03.mp4\\nescena04.mp4\\nescena05.mp4\\nescena06.mp4\\nescena07.mp4\\nescena08.mp4\\r\\n\\r\\nEsta carpeta está dentro de NAVIDAD-data\\\\media\\\\ESCENAS\\\\01_VIDEOS. No hace falta subir los videos a GitHub.\\r\\n', 'utf8');
}
const questionsFile = path.join(dataDir, 'questions.json');
const defaultQuestionsFile = path.join(__dirname, 'default-questions.json');
if (!fs.existsSync(questionsFile)) {
  fs.writeFileSync(questionsFile, fs.existsSync(defaultQuestionsFile) ? fs.readFileSync(defaultQuestionsFile, 'utf8') : '[]', 'utf8');
} else {
  try {
    const savedQuestions = JSON.parse(fs.readFileSync(questionsFile, 'utf8'));
    if (Array.isArray(savedQuestions) && savedQuestions.length === 0 && fs.existsSync(defaultQuestionsFile)) {
      fs.writeFileSync(questionsFile, fs.readFileSync(defaultQuestionsFile, 'utf8'), 'utf8');
    }
  } catch {
    // Preserve the existing file if it cannot be parsed; the editor can repair it.
  }
}

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: true }, maxHttpBufferSize: 1e6 });
const PORT = Number(process.env.PORT || 3001);
const rooms = new Map();
const socketRooms = new Map();
const socketPlayers = new Map();
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, mediaDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, crypto.randomUUID() + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|ogg|quicktime)|audio\/(mpeg|mp3|wav|ogg|webm|mp4|aac|x-wav))$/i;
    cb(allowed.test(file.mimetype) ? null : new Error('Formato de archivo no admitido.'), allowed.test(file.mimetype));
  }
});

function validCharacter(value) {
 if (!value || typeof value !== 'object') return null;
 const bodies = new Set(["BOSTERO","COCINA","DARK","ENFERMERA","GALLINA","GOKU","HIPPIE","MAESTRA","MUJER","ROCK","ROSADA","SCORPION"]);
 const faces = new Set(["ALFA","BETA","GAMA","OMEGA"]);
 const body = bodies.has(value.body) ? value.body : null;
 const face = faces.has(value.face) ? value.face : 'ALFA';
 return body ? { body, face } : null;
}
function readQuestions() {
  try { return attachTriviaMedia(JSON.parse(fs.readFileSync(questionsFile, 'utf8'))); }
  catch { return []; }
}
function writeQuestions(questions) {
  fs.writeFileSync(questionsFile, JSON.stringify(questions, null, 2), 'utf8');
}
function getAddresses() {
  const addresses = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const item of entries || []) {
      if (item.family === 'IPv4' && !item.internal) addresses.push(item.address);
    }
  }
  return addresses;
}
function makeCode() {
  return crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
}
function publicRoom(room) {
  const category = room.categoryState;
  const tie = room.tieBreaker;
  return {
    code: room.code, stage: room.stage, questionNumber: room.questionNumber, totalQuestions: room.totalQuestions || 0, scoreAnimation: room.scoreAnimation || null, lastDisconnectedName: room.lastDisconnectedName || '',
    question: room.question, secondsSetting: room.secondsSetting,
    secondsLeft: room.secondsLeft, revealedCount: room.revealedCount,
    players: [...room.players.values()].map(({ id, name, avatar, character, answer, answerTime, responseTimeTotal, points, action, online, actionAt, npc }) => ({ id, name, avatar, character, answer, answerTime, responseTimeTotal: responseTimeTotal || 0, points, action, online, actionAt, npc: Boolean(npc) })),
    answersReceived: [...room.players.values()].filter(player => player.answer !== null).length,
    categoryState: category ? {
      categories: category.categories,
      usedCategories: category.usedCategories,
      availableCategories: category.categories.filter(name => !category.usedCategories.includes(name)),
      voteOptions: category.voteOptions || [],
      selectedCategory: category.selectedCategory,
      selectionType: category.selectionType,
      selectedPlayerId: category.selectedPlayerId,
      spinResult: category.spinResult,
      spinId: category.spinId,
      votedPlayerIds: Object.keys(category.votes),
      votesReceived: Object.keys(category.votes).length,
      eligibleVoters: [...room.players.values()].filter(player => player.online).length
    } : null,
    tieBreaker: tie ? { id: tie.id, playerIds: tie.playerIds, submittedPlayerIds: Object.keys(tie.choices), round: tie.round, message: tie.message, returnStage: tie.returnStage } : null,
    tieBreakResult: room.tieBreakResult || null, tieBreakOrder: room.tieBreakOrder || [],
    duel: room.duel ? { id: room.duel.id, challenge: room.duel.challenge, playerIds: room.duel.playerIds, startAt: room.duel.startAt, durationMs: room.duel.durationMs, round: room.duel.round, rolls: room.duel.rolls, holderId: room.duel.holderId, signalAt: room.duel.signalAt, signalActive: room.duel.signalActive, cycleMs: room.duel.cycleMs, targetPhase: room.duel.targetPhase, attempts: room.duel.attempts, choices: room.duel.choices || {}, locked: Boolean(room.duel.pendingFinish), testMode: Boolean(room.duel.testMode) } : null,
    duelResult: room.duelResult || null, duelUsed: Boolean(room.duelUsed), duelOffer: Boolean(room.duelOffer)
  };
}
function broadcast(room) { scheduleNpcStage(room); io.to(room.code).emit('room:state', publicRoom(room)); }
function randomItem(items) { return items[crypto.randomInt(items.length)]; }
const NPC_NAMES=['TURBO','CHISPA','PANTERA','PIXEL','MATE','RAYO','FURIA','BAMBI','ROCKY','NINJA','TITÁN','PIRATA','LOCO','FLASH','COCO','TRUENO','MORITA','ZORRO','FÉNIX','BICHO'];
function scheduleNpcStage(room) {
  const duel=room.duel;
  const key=[room.stage,room.questionNumber,room.question?.id||'',duel?.id||'',duel?.round||'',duel?.holderId||'',duel?.signalActive?'signal':'wait',room.categoryState?.spinId||''].join(':');
  if(room.npcScheduledKey===key)return;
  for(const timer of room.npcTimers||[])clearTimeout(timer); room.npcTimers=[]; room.npcScheduledKey=key;
  const schedule=(fn,delay)=>{const timer=setTimeout(()=>{room.npcTimers=room.npcTimers.filter(item=>item!==timer);fn();},delay);room.npcTimers.push(timer);};
  const npcs=[...room.players.values()].filter(player=>player.npc&&player.online); if(!npcs.length)return;
  if(room.stage==='category-vote'&&room.categoryState){
    for(const player of npcs)if(!Object.hasOwn(room.categoryState.votes,player.id))schedule(()=>{
      if(room.stage!=='category-vote'||!room.categoryState||Object.hasOwn(room.categoryState.votes,player.id))return;
      const options=room.categoryState.voteOptions||[]; if(!options.length)return; room.categoryState.votes[player.id]=randomItem(options);
      const online=[...room.players.values()].filter(item=>item.online); if(online.length&&online.every(item=>Object.hasOwn(room.categoryState.votes,item.id)))resolveCategoryVote(room); broadcast(room);
    },crypto.randomInt(900,6500));
  }
  if(room.stage==='category-choice'&&room.categoryState){const player=room.players.get(room.categoryState.selectedPlayerId);if(player?.npc)schedule(()=>{
    if(room.stage!=='category-choice'||room.categoryState?.selectedPlayerId!==player.id)return;const options=room.categoryState.categories.filter(name=>!room.categoryState.usedCategories.includes(name));if(!options.length)return;
    const chosen=randomItem(options);room.categoryState.selectedCategory=chosen;room.categoryState.usedCategories.push(chosen);room.stage='category-result';broadcast(room);
  },1800);}
  if(room.stage==='question'&&room.question){
    for(const player of npcs)if(player.answer===null||player.answer===undefined)schedule(()=>{
      if(room.stage!=='question'||(player.answer!==null&&player.answer!==undefined))return;const correct=Number.isInteger(room.question?.correct)?room.question.correct:0;
      const answer=crypto.randomInt(100)<(45+crypto.randomInt(46))?correct:randomItem([0,1,2,3].filter(value=>value!==correct));player.answer=answer;player.answerTime=Math.max(0,Date.now()-(room.questionStartedAt||Date.now()));player.responseTimeTotal=(player.responseTimeTotal||0)+player.answerTime;broadcast(room);
    },crypto.randomInt(2500,Math.max(2600,Math.min(18000,(room.secondsSetting||30)*650))));
  }
  if(room.stage==='duel'&&duel){
    const participants=duel.playerIds.map(id=>room.players.get(id)).filter(Boolean);
    if(duel.challenge==='dice'){for(const player of participants.filter(item=>item.npc))if(!Object.hasOwn(duel.rolls,player.id))schedule(()=>{
      if(room.stage!=='duel'||room.duel?.id!==duel.id||Object.hasOwn(duel.rolls,player.id))return;duel.rolls[player.id]=crypto.randomInt(1,7);duel.choices[player.id]='Sacó '+duel.rolls[player.id]+' en el dado';const entries=Object.entries(duel.rolls);
      if(entries.length===2){if(entries[0][1]!==entries[1][1]){const winnerId=entries[0][1]>entries[1][1]?entries[0][0]:entries[1][0];finishSurpriseDuel(room,winnerId,'El dado más alto gana.');return;}duel.round++;duel.rolls={};}broadcast(room);
    },crypto.randomInt(1200,3600));}
    if(duel.challenge==='bomb'&&room.players.get(duel.holderId)?.npc)schedule(()=>{
      if(room.stage!=='duel'||room.duel?.id!==duel.id||room.duel.holderId!==duel.holderId)return;const recipients=duel.playerIds.filter(id=>id!==duel.holderId&&room.players.get(id)?.online);if(!recipients.length)return;
      duel.choices[duel.holderId]='Pasó la bomba';duel.holderId=randomItem(recipients);duel.choices[duel.holderId]='Recibió la bomba';broadcast(room);
    },crypto.randomInt(1400,3100));
    if(duel.challenge==='precision'){for(const player of participants.filter(item=>item.npc))if(!duel.attempts[player.id])schedule(()=>{
      if(room.stage!=='duel'||room.duel?.id!==duel.id)return;const elapsed=Math.max(0,Date.now()-duel.startAt),phase=(elapsed%duel.cycleMs)/duel.cycleMs,raw=Math.abs(phase-duel.targetPhase),delta=Math.min(raw,1-raw);
      duel.attempts[player.id]=1;duel.bestAttempts[player.id]={delta};duel.choices[player.id]='1 intento · mejor precisión '+Math.round((1-delta)*100)+'%';if(delta<=.035){finishSurpriseDuel(room,player.id,'¡Precisión perfecta!');return;}broadcast(room);
    },crypto.randomInt(3500,7500));}
    if(duel.challenge==='reflex'&&duel.signalActive){for(const player of participants.filter(item=>item.npc))if(!Object.hasOwn(duel.choices,player.id))schedule(()=>{
      if(room.stage==='duel'&&room.duel?.id===duel.id&&room.duel.signalActive&&!Object.hasOwn(duel.choices,player.id)){duel.choices[player.id]='Tocó después de la señal';finishSurpriseDuel(room,player.id,'¡Reflejos más rápidos!');}
    },crypto.randomInt(180,900));}
  }
  if(room.stage==='tiebreaker'&&room.tieBreaker){for(const playerId of room.tieBreaker.playerIds){const player=room.players.get(playerId);if(player?.npc&&!Object.hasOwn(room.tieBreaker.choices,playerId))schedule(()=>{
    if(room.stage!=='tiebreaker'||!room.tieBreaker||Object.hasOwn(room.tieBreaker.choices,playerId))return;room.tieBreaker.choices[playerId]=randomItem(['piedra','papel','tijera']);room.tieBreaker.message='';broadcast(room);
  },crypto.randomInt(900,2600));}}
}
function shuffle(items) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=crypto.randomInt(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
function clearDuelTimers(room) {
  for(const key of ['duelTimer','duelReturnTimer','duelSignalTimer','duelTieTimer','duelFinishTimer']) {
    if(room[key]) clearTimeout(room[key]);
    room[key]=null;
  }
}
function finishSurpriseDuel(room,winnerId,reason='') {
  const duel=room?.duel;
  if(!duel||room.stage!=='duel')return;
  const elapsed=Date.now()-duel.startAt;
  if(elapsed<5000){
    if(duel.pendingFinish)return;
    duel.pendingFinish={winnerId,reason};
    room.duelFinishTimer=setTimeout(()=>finishSurpriseDuel(room,winnerId,reason),5000-elapsed);
    broadcast(room);return;
  }
  clearDuelTimers(room);
  const winner=winnerId?room.players.get(winnerId):null;
  const testMode=Boolean(duel.testMode),bonusPoints=!testMode&&winner?100:0,scoreChanges=[];
  if(!testMode&&duel.challenge==='bomb'){
    for(const id of duel.playerIds){if(id===duel.holderId)continue;const survivor=room.players.get(id);if(!survivor)continue;const from=Number(survivor.points)||0,to=from+100;survivor.points=to;scoreChanges.push({id,from,to});}
  }else if(winner&&bonusPoints){const from=Number(winner.points)||0,to=from+100;winner.points=to;scoreChanges.push({id:winner.id,from,to});}
  const returnStage=testMode?'welcome':'score';
  const choices={...(duel.choices||{})};if(duel.challenge==='bomb'&&duel.holderId)choices[duel.holderId]='Tenía la bomba al terminar';for(const id of duel.playerIds)if(!choices[id])choices[id]=duel.challenge==='bomb'?'No tuvo la bomba al terminar':'No realizó una acción';
  const loserId=duel.challenge==='bomb'?(duel.holderId||null):(winner?duel.playerIds.find(id=>id!==winner.id)||null:null);
  room.duelResult={id:duel.id,challenge:duel.challenge,playerIds:[...duel.playerIds],winnerId:winner?.id||null,loserId,bonusPoints,scoreChanges,reason,returnStage,testMode,choices};
  room.duel=null;room.stage='duel-result';broadcast(room);
  const resultId=room.duelResult.id;
  room.duelReturnTimer=setTimeout(()=>{
    if(room.stage==='duel-result'&&room.duelResult?.id===resultId){
      room.duelResult=null;room.stage=returnStage;room.duelReturnTimer=null;if(returnStage==='score'&&scoreChanges.length)room.scoreAnimation={id:crypto.randomUUID(),startedAt:Date.now(),changes:scoreChanges};broadcast(room);
    }
  },5500);
}
function startSurpriseDuel(room, challenge=null, testMode=false) {
  if(room.duel||(!testMode&&(room.stage!=='score'||!room.duelOffer))||(testMode&&room.stage!=='welcome'))return false;
  const online=shuffle([...room.players.values()].filter(player=>player.online));
  if(online.length<2)return false;
  const selectedChallenge=challenge||randomItem(['dice','bomb','precision','reflex']);
  const playerIds=(selectedChallenge==='bomb'?online:online.slice(0,2)).map(player=>player.id);
  if(!['dice','bomb','precision','reflex'].includes(selectedChallenge))return false;
  const startAt=Date.now(),durationMs=selectedChallenge==='dice'?20000:crypto.randomInt(7000,12001);
  const duel={id:crypto.randomUUID(),challenge:selectedChallenge,playerIds,startAt,durationMs,round:1,rolls:{},attempts:{},bestAttempts:{},choices:{},holderId:selectedChallenge==='bomb'?randomItem(playerIds):null,signalAt:selectedChallenge==='reflex'?startAt+crypto.randomInt(1800,Math.max(1801,Math.min(4500,durationMs-500))):null,signalActive:false,cycleMs:1800,targetPhase:.72,testMode};
  if(!testMode){room.duelOffer=false;room.duelUsed=true;}
  room.duel=duel;room.duelResult=null;room.stage='duel';
  if(selectedChallenge==='bomb'&&duel.holderId)duel.choices[duel.holderId]='Recibió la bomba';
  if(selectedChallenge==='reflex')room.duelSignalTimer=setTimeout(()=>{if(room.duel?.id!==duel.id||room.stage!=='duel')return;room.duel.signalActive=true;room.duelSignalTimer=null;broadcast(room);},Math.max(0,duel.signalAt-Date.now()));
  room.duelTimer=setTimeout(()=>{
    if(room.duel?.id!==duel.id||room.stage!=='duel')return;
    if(room.duel.pendingFinish){finishSurpriseDuel(room,room.duel.pendingFinish.winnerId,room.duel.pendingFinish.reason);return;}
    let winnerId=null,reason='Se terminó el tiempo.';
    if(selectedChallenge==='bomb'){const survivors=playerIds.filter(id=>id!==room.duel.holderId&&room.players.get(id)?.online);winnerId=survivors.length?randomItem(survivors):null;}
    if(selectedChallenge==='dice'){const entries=Object.entries(room.duel.rolls||{});if(entries.length===1){room.duelTimer=setTimeout(()=>{if(room.duel?.id===duel.id&&room.stage==='duel')finishSurpriseDuel(room,entries[0][0],'El otro participante no llegó a lanzar el dado.');},15000);room.duel.durationMs+=15000;broadcast(room);return;}if(entries.length===2&&entries[0][1]!==entries[1][1])winnerId=entries[0][1]>entries[1][1]?entries[0][0]:entries[1][0];}
    if(selectedChallenge==='precision'){const attempts=playerIds.map(id=>({id,delta:room.duel.bestAttempts?.[id]?.delta??Infinity})).sort((a,b)=>a.delta-b.delta);if(Number.isFinite(attempts[0]?.delta)&&attempts[0].delta!==(attempts[1]?.delta??Infinity))winnerId=attempts[0].id;}
    if(selectedChallenge==='reflex'&&room.duel.falseStartId)winnerId=playerIds.find(id=>id!==room.duel.falseStartId)||null;
    finishSurpriseDuel(room,winnerId,reason);
  },durationMs);
  broadcast(room);return true;
}
function beginCategorySpin(room) {
  const available = room.categoryState.categories.filter(name => !room.categoryState.usedCategories.includes(name));
  if (!available.length) { room.stage = 'final'; return; }
  const connected = [...room.players.values()].filter(player => player.online);
  const pool = [...connected.map(player => ({ type: 'player', playerId: player.id })), { type: 'vote' }];
  const result = randomItem(pool);
  room.categoryState.selectedCategory = null;
  room.categoryState.selectionType = null;
  room.categoryState.selectedPlayerId = null;
  room.categoryState.votes = {};
  room.categoryState.voteOptions = [];
  room.categoryState.spinResult = result;
  room.categoryState.spinId = crypto.randomUUID();
  room.stage = 'category-spin';
}
function resolveCategoryVote(room) {
  const category = room.categoryState;
  if (category.voteTimer) { clearTimeout(category.voteTimer); category.voteTimer = null; }
  const available = (category.voteOptions?.length ? category.voteOptions : category.categories.filter(name => !category.usedCategories.includes(name)));
  const counts = new Map(available.map(name => [name, 0]));
  for (const choice of Object.values(category.votes)) if (counts.has(choice)) counts.set(choice, counts.get(choice) + 1);
  const high = Math.max(0, ...counts.values());
  const finalists = available.filter(name => counts.get(name) === high);
  const winner = randomItem(finalists.length ? finalists : available);
  category.selectedCategory = winner;
  category.usedCategories.push(winner);
  category.selectionType = 'vote';
  room.stage = 'category-result';
}


app.use(express.json({ limit: '2mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'NAVIDAD', addresses: getAddresses(), port: PORT }));
app.get('/api/questions', (_req, res) => res.json(readQuestions()));
app.post('/api/questions', (req, res) => {
  const questions = Array.isArray(req.body?.questions) ? req.body.questions : null;
  if (!questions) return res.status(400).json({ error: 'Se esperaba una lista de preguntas.' });
  writeQuestions(questions);
  res.json({ ok: true, count: questions.length });
});
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo.' });
  res.json({ ok: true, url: '/media/' + req.file.filename, name: req.file.originalname, type: req.file.mimetype });
});
app.use('/media', express.static(mediaDir));
app.use('/multimedia', express.static(multimediaDir));
app.use(express.static(path.join(rootDir, 'dist')));
app.get('*', (_req, res, next) => {
  res.sendFile(path.join(rootDir, 'dist', 'index.html'), error => error && next());
});
app.use((error, _req, res, _next) => {
  res.status(400).json({ error: error.message || 'No se pudo procesar el archivo.' });
});

io.on('connection', socket => {
  socket.on('host:create-room', (_payload, callback) => {
    const code = makeCode();
    const room = { code, lastDisconnectedName: '', hostId: socket.id, stage: 'welcome', questionNumber: 1, question: null, totalQuestions: 0, scoreAnimation: null, secondsSetting: 30, secondsLeft: 30, revealedCount: 0, pointsPerCorrect: 100, scoredQuestionNumber: 0, players: new Map(), npcTimers: [], npcScheduledKey: null, tieBreaker: null, tieBreakOrder: [], categoryState: null, duel: null, duelResult: null, duelUsed: false, duelOffer: false, duelTimer: null, duelReturnTimer: null, duelSignalTimer: null, duelTieTimer: null, duelFinishTimer: null };
    rooms.set(code, room); socket.join(code); socketRooms.set(socket.id, code);
    callback?.({ ok: true, room: publicRoom(room), addresses: getAddresses(), port: PORT });
  });
  socket.on('player:join', ({ code, name, avatar, character, deviceId }, callback) => {
    const requestedCode = String(code || '').toUpperCase();
    const activeRooms = [...rooms.values()];
    const room = rooms.get(requestedCode) || (!requestedCode && activeRooms.length === 1 ? activeRooms[0] : null);
    if (!room) return callback?.({ ok: false, error: requestedCode ? 'No encontramos esa sala. Volvé a escanear el QR del presentador.' : 'No se pudo identificar una única sala. Escaneá el QR del presentador para ingresar.' });
    const cleanName = String(name || '').trim().slice(0, 24);
    const stableId = String(deviceId || '').trim().slice(0, 100);
    if (!cleanName || !stableId) return callback?.({ ok: false, error: 'Falta el nombre o la identificación del dispositivo.' });
    let player = room.players.get(stableId);
    if (!player && room.players.size >= 20) return callback?.({ ok: false, error: 'La sala ya tiene sus 20 lugares ocupados.' });
    if (player?.socketId && player.socketId !== socket.id) {
      const previous = io.sockets.sockets.get(player.socketId);
      if (previous) { socketRooms.delete(previous.id); socketPlayers.delete(previous.id); previous.leave(room.code); previous.disconnect(true); }
    }
    const ip = String(socket.handshake.headers['x-forwarded-for'] || socket.handshake.address || '').split(',')[0].trim().replace(/^::ffff:/, '');
    const sameIpPlayer = ip ? [...room.players.values()].find(item => item.ip === ip && item.id !== stableId) : null;
    if (sameIpPlayer) return callback?.({ ok: false, error: 'Este teléfono ya ocupa un lugar en esta sala. Volvé a entrar desde el navegador donde te registraste.' });
    if (!player) {
      player = { id: stableId, name: cleanName, avatar: String(avatar || '😀'), character: validCharacter(character), answer: null, answerTime: null, responseTimeTotal: 0, points: 0, action: 'wave', actionAt: 0, online: true, lastSeen: Date.now(), ip, socketId: socket.id };
      room.players.set(stableId, player);
    } else {
      Object.assign(player, { name: cleanName, avatar: String(avatar || player.avatar), character: validCharacter(character) || player.character, online: true, lastSeen: Date.now(), ip, socketId: socket.id });
    }
    socket.join(room.code); socketRooms.set(socket.id, room.code); socketPlayers.set(socket.id, stableId);
    callback?.({ ok: true, playerId: stableId, room: publicRoom(room) }); broadcast(room);
  });
  socket.on('host:add-npcs', ({ count }, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));if(!room||room.hostId!==socket.id||room.stage!=='welcome')return callback?.({ok:false,error:'Los NPC se agregan desde la sala de espera.'});
    const requested=Math.max(1,Math.min(20,Math.floor(Number(count)||1))),available=20-room.players.size,amount=Math.min(requested,available);if(amount<=0)return callback?.({ok:false,error:'La sala ya tiene sus 20 lugares ocupados.'});
    const bodies=['BOSTERO','COCINA','DARK','ENFERMERA','GALLINA','GOKU','HIPPIE','MAESTRA','MUJER','ROCK','ROSADA','SCORPION'],faces=['ALFA','BETA','GAMA','OMEGA'],emojis=['🤖','👾','🎮','🦊','🐸','😎','👑','🐼','🚀','🐯'];
    for(let i=0;i<amount;i++){const id='npc-'+crypto.randomUUID(),serial=[...room.players.values()].filter(player=>player.npc).length+1;room.players.set(id,{id,name:NPC_NAMES[(serial-1)%NPC_NAMES.length]+' '+String(serial).padStart(2,'0'),avatar:randomItem(emojis),character:{body:randomItem(bodies),face:randomItem(faces)},answer:null,points:0,action:'wave',actionAt:0,online:true,lastSeen:Date.now(),ip:null,socketId:null,npc:true});}
    callback?.({ok:true,added:amount,total:[...room.players.values()].filter(player=>player.npc).length});broadcast(room);
  });
  socket.on('host:remove-npcs', (_payload, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));if(!room||room.hostId!==socket.id||room.stage!=='welcome')return callback?.({ok:false,error:'Los NPC se quitan desde la sala de espera.'});
    for(const [id,player] of room.players)if(player.npc)room.players.delete(id);room.npcScheduledKey=null;for(const timer of room.npcTimers||[])clearTimeout(timer);room.npcTimers=[];callback?.({ok:true});broadcast(room);
  });
  socket.on('host:kick-player', ({ playerId }, callback) => {
    const code = socketRooms.get(socket.id), room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return callback?.({ ok: false, error: 'Solo el presentador puede quitar participantes.' });
    if (room.stage !== 'welcome') return callback?.({ ok: false, error: 'Solo se pueden quitar participantes desde la pantalla de selección.' });
    const id = String(playerId || '');
    const player = room.players.get(id);
    if (!player) return callback?.({ ok: false, error: 'Ese participante ya no está en la sala.' });
    room.players.delete(id);
    const playerSocket = player.socketId && io.sockets.sockets.get(player.socketId);
    if (playerSocket) {
      playerSocket.emit('player:kicked');
      socketRooms.delete(playerSocket.id);
      socketPlayers.delete(playerSocket.id);
      playerSocket.leave(room.code);
    }
    callback?.({ ok: true });
    broadcast(room);
  });
  socket.on('player:leave', (_payload, callback) => {
    const code = socketRooms.get(socket.id), playerId = socketPlayers.get(socket.id), room = rooms.get(code);
    if (room && playerId) { room.players.delete(playerId); broadcast(room); }
    socketRooms.delete(socket.id); socketPlayers.delete(socket.id);
    socket.leave(code);
    callback?.({ ok: true });
  });
  socket.on('player:customize', ({ character }, callback) => { const room = rooms.get(socketRooms.get(socket.id)), player = room?.players.get(socketPlayers.get(socket.id)); if (!player?.online) return callback?.({ ok: false, error: 'No estás conectado a una sala.' }); const clean = validCharacter(character); if (!clean) return callback?.({ ok: false, error: 'La personalización no es válida.' }); player.character = clean; callback?.({ ok: true }); broadcast(room); });
  socket.on('player:heartbeat', () => {
    const room = rooms.get(socketRooms.get(socket.id)), player = room?.players.get(socketPlayers.get(socket.id));
    if (player) { player.lastSeen = Date.now(); if (!player.online) { player.online = true; broadcast(room); } }
  });
  socket.on('player:action', ({ action }) => {
    const room = rooms.get(socketRooms.get(socket.id)), player = room?.players.get(socketPlayers.get(socket.id));
    if (!player || !player.online) return;
    if (['dance', 'wave', 'jump', 'heart', 'like', 'laugh', 'fire', 'party', 'wow', 'love', 'clap', 'skull'].includes(action)) { player.action = action; player.actionAt = Date.now(); broadcast(room); }
  });
  socket.on('player:answer', ({ answer }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), player = room?.players.get(socketPlayers.get(socket.id));
    if (!player || !player.online || room.stage !== 'question') return callback?.({ ok: false, error: 'La pregunta está cerrada.' });
    if (!Number.isInteger(answer) || answer < 0 || answer > 3) return callback?.({ ok: false, error: 'Respuesta inválida.' });
    if(player.answer!==null&&player.answer!==undefined)return callback?.({ok:false,error:'Ya registraste tu respuesta.'}); player.answer = answer; player.answerTime=Math.max(0,Date.now()-(room.questionStartedAt||Date.now())); player.responseTimeTotal=(player.responseTimeTotal||0)+player.answerTime; callback?.({ ok: true }); broadcast(room);
  });
  socket.on('player:duel-action', ({ action }, callback) => {
    const room=rooms.get(socketRooms.get(socket.id)),id=socketPlayers.get(socket.id),duel=room?.duel;
    if(!room||room.stage!=='duel'||!duel||!duel.playerIds.includes(id))return callback?.({ok:false,error:'No participás de este duelo.'});
    if(duel.pendingFinish)return callback?.({ok:false,error:'El resultado ya está definido.'});
    if(action==='roll'&&duel.challenge==='dice'){
      if(Object.hasOwn(duel.rolls,id))return callback?.({ok:false,error:'Ya lanzaste el dado.'});
      duel.rolls[id]=crypto.randomInt(1,7);duel.choices[id]='Sacó '+duel.rolls[id]+' en el dado';const entries=Object.entries(duel.rolls);
      if(entries.length===2){
        if(entries[0][1]!==entries[1][1]){const winnerId=entries[0][1]>entries[1][1]?entries[0][0]:entries[1][0];callback?.({ok:true});finishSurpriseDuel(room,winnerId,'El dado más alto gana.');return;}
        duel.round++;duel.rolls={};
        room.duelTieTimer=setTimeout(()=>{if(room.duel?.id===duel.id){room.duelTieTimer=null;broadcast(room);}},650);
      }
      callback?.({ok:true});broadcast(room);return;
    }
    if(action==='pass'&&duel.challenge==='bomb'){
      if(duel.holderId!==id)return callback?.({ok:false,error:'La bomba no está en tus manos.'});
      duel.choices[id]='Pasó la bomba';const recipients=duel.playerIds.filter(playerId=>playerId!==id&&room.players.get(playerId)?.online);if(!recipients.length)return callback?.({ok:false,error:'No hay otro participante conectado para recibir la bomba.'});duel.holderId=randomItem(recipients);duel.choices[duel.holderId]='Recibió la bomba';callback?.({ok:true});broadcast(room);return;
    }
    if(action==='tap'&&duel.challenge==='precision'){
      const elapsed=Math.max(0,Date.now()-duel.startAt),phase=(elapsed%duel.cycleMs)/duel.cycleMs,raw=Math.abs(phase-duel.targetPhase),delta=Math.min(raw,1-raw);
      duel.attempts[id]=(duel.attempts[id]||0)+1;
      if(!duel.bestAttempts[id]||delta<duel.bestAttempts[id].delta)duel.bestAttempts[id]={delta};
      duel.choices[id]=`${duel.attempts[id]} intento(s) · mejor precisión ${Math.round((1-duel.bestAttempts[id].delta)*100)}%`;
      callback?.({ok:true,delta});if(delta<=.035){finishSurpriseDuel(room,id,'¡Precisión perfecta!');return;}broadcast(room);return;
    }
    if(action==='tap'&&duel.challenge==='reflex'){
      if(!duel.signalActive){duel.falseStartId=id;duel.choices[id]='Tocó antes de la señal';callback?.({ok:true,early:true});finishSurpriseDuel(room,duel.playerIds.find(playerId=>playerId!==id)||null,'Salida en falso.');return;}
      duel.choices[id]='Tocó después de la señal';callback?.({ok:true});finishSurpriseDuel(room,id,'¡Reflejos más rápidos!');return;
    }
    callback?.({ok:false,error:'Acción no válida para este desafío.'});
  });
  socket.on('player:tie-choice', ({ choice }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), id = socketPlayers.get(socket.id), tie = room?.tieBreaker;
    if (!tie || room.stage !== 'tiebreaker' || !tie.playerIds.includes(id)) return callback?.({ ok: false, error: 'No participás de este desempate.' });
    if (!['piedra', 'papel', 'tijera'].includes(choice)) return callback?.({ ok: false, error: 'Opción inválida.' });
    if (Object.hasOwn(tie.choices, id)) return callback?.({ ok: false, error: 'Ya registraste tu elección.' });
    tie.choices[id] = choice; tie.message = ''; callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:start-category-game', ({ categories }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id || room.stage !== 'welcome') return callback?.({ ok: false, error: 'La partida ya comenzó o no estás en la sala de espera.' });
    const clean = [...new Set((Array.isArray(categories) ? categories : []).map(value => String(value || '').trim()).filter(Boolean))];
    if (!clean.length) return callback?.({ ok: false, error: 'No hay categorías disponibles para jugar.' });
    if (![...room.players.values()].some(player => player.online)) return callback?.({ ok: false, error: 'Tiene que haber al menos un jugador conectado.' });
    room.categoryState = { categories: clean, usedCategories: [], selectedCategory: null, selectionType: null, selectedPlayerId: null, spinResult: null, votes: {} };
    clearDuelTimers(room); room.duel=null; room.duelResult=null; room.duelUsed=false; room.duelOffer=false;
    room.questionNumber = 1; room.question = null; room.scoredQuestionNumber = 0; room.tieBreakOrder = []; room.tieBreakResult = null;
    for (const player of room.players.values()) { player.points = 0; player.answer = null; player.answerTime = null; player.responseTimeTotal = 0; }
    beginCategorySpin(room);
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:back-to-category-spin', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), state = room?.categoryState;
    if (!room || room.hostId !== socket.id || room.stage !== 'category-result' || !state) return callback?.({ ok: false, error: 'No hay una categoría seleccionada.' });
    state.usedCategories = state.usedCategories.filter(name => name !== state.selectedCategory);
    state.selectedCategory = null; state.selectionType = null; state.selectedPlayerId = null;
    beginCategorySpin(room); callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:choose-category-direct', ({ category: chosen }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), state = room?.categoryState;
    if (!room || room.hostId !== socket.id || room.stage !== 'category-spin' || !state) return callback?.({ ok: false, error: 'No hay una selección de trivia activa.' });
    const available = state.categories.filter(name => !state.usedCategories.includes(name));
    if (!available.includes(chosen)) return callback?.({ ok: false, error: 'Esa trivia ya fue utilizada o no está disponible.' });
    state.selectedCategory = chosen; state.usedCategories.push(chosen); state.selectionType = 'host'; state.selectedPlayerId = null; room.stage = 'category-result';
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:complete-category-spin', ({ spinId }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), category = room?.categoryState;
    if (!room || room.hostId !== socket.id || room.stage !== 'category-spin' || !category?.spinResult || category.spinId !== spinId) return callback?.({ ok: false, error: 'El sorteo cambió o ya terminó.' });
    if (category.spinResult.type === 'vote') {
      category.selectionType = 'vote'; category.votes = {};
      const available = category.categories.filter(name => !category.usedCategories.includes(name));
      category.voteOptions = shuffle(available).slice(0, 4);
      room.stage = 'category-vote';
      category.voteTimer = setTimeout(() => { if (room.stage === 'category-vote' && room.categoryState === category) { resolveCategoryVote(room); broadcast(room); } }, 30000);
    } else {
      const player = room.players.get(category.spinResult.playerId);
      if (!player?.online) { beginCategorySpin(room); callback?.({ ok: true, restarted: true }); broadcast(room); return; }
      category.selectionType = 'player'; category.selectedPlayerId = player.id; room.stage = 'category-choice';
    }
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('player:choose-category', ({ category: chosen }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), id = socketPlayers.get(socket.id), category = room?.categoryState, player = room?.players.get(id);
    if (!room || !player?.online || room.stage !== 'category-choice' || category?.selectedPlayerId !== id) return callback?.({ ok: false, error: 'No te toca elegir la categoría o estás desconectado.' });
    const available = category.categories.filter(name => !category.usedCategories.includes(name));
    if (!available.includes(chosen)) return callback?.({ ok: false, error: 'Esa categoría ya fue utilizada o no existe.' });
    category.selectedCategory = chosen; category.usedCategories.push(chosen); room.stage = 'category-result';
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('player:vote-category', ({ category: chosen }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), id = socketPlayers.get(socket.id), state = room?.categoryState;
    if (!room || room.stage !== 'category-vote' || !state) return callback?.({ ok: false, error: 'La votación no está abierta.' });
    const player = room.players.get(id);
    if (!player?.online) return callback?.({ ok: false, error: 'Tu dispositivo está desconectado.' });
    const available = state.voteOptions?.length ? state.voteOptions : state.categories.filter(name => !state.usedCategories.includes(name));
    if (!available.includes(chosen)) return callback?.({ ok: false, error: 'Esa categoría ya no está disponible.' });
    if (Object.hasOwn(state.votes, id)) return callback?.({ ok: false, error: 'Ya registramos tu voto.' });
    state.votes[id] = chosen;
    const onlineIds = [...room.players.values()].filter(item => item.online).map(item => item.id);
    if (onlineIds.length && onlineIds.every(playerId => Object.hasOwn(state.votes, playerId))) resolveCategoryVote(room);
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:finalize-category-vote', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id || room.stage !== 'category-vote' || !room.categoryState) return callback?.({ ok: false, error: 'No hay una votación activa.' });
    resolveCategoryVote(room); callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:next-category-selection', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id || room.stage !== 'round-winner' || !room.categoryState) return callback?.({ ok: false, error: 'La ronda actual todavía no terminó.' });
    const available = room.categoryState.categories.filter(name => !room.categoryState.usedCategories.includes(name));
    if (!available.length) return callback?.({ ok: false, error: 'No quedan más trivias para jugar.' });
    room.scoredQuestionNumber = 0; room.questionNumber = 1; room.question = null; room.revealedCount = 0;
    room.duelOffer = false; room.duel = null; room.duelResult = null; room.duelUsed = false;
    room.tieBreaker = null; room.tieBreakResult = null; room.tieBreakOrder = [];
    for (const player of room.players.values()) { player.points = 0; player.answer = null; player.answerTime = null; player.responseTimeTotal = 0; }
    beginCategorySpin(room);
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:skip-duel-round', (_payload, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));
    if(!room||room.hostId!==socket.id||room.stage!=='duel'||!room.duel)return callback?.({ok:false,error:'No hay un duelo activo.'});
    const returnStage=room.duel.testMode?'welcome':'score';
    clearDuelTimers(room);room.duel=null;room.duelResult=null;room.duelOffer=false;room.stage=returnStage;
    callback?.({ok:true});broadcast(room);
  });
  socket.on('host:accept-duel', (_payload, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));
    if(!room||room.hostId!==socket.id||room.stage!=='score'||!room.duelOffer)return callback?.({ok:false,error:'No hay una propuesta de duelo pendiente.'});
    if(!startSurpriseDuel(room))return callback?.({ok:false,error:'Se necesitan al menos dos participantes conectados.'});
    callback?.({ok:true});broadcast(room);
  });
  socket.on('host:skip-duel', (_payload, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));
    if(!room||room.hostId!==socket.id||room.stage!=='score'||!room.duelOffer)return callback?.({ok:false,error:'No hay una propuesta de duelo pendiente.'});
    room.duelOffer=false;callback?.({ok:true});broadcast(room);
  });
  socket.on('host:start-duel-test', ({challenge}, callback) => {
    const room=rooms.get(socketRooms.get(socket.id));
    if(!room||room.hostId!==socket.id||room.stage!=='welcome')return callback?.({ok:false,error:'La prueba solo se puede iniciar desde la sala de espera.'});
    if(!startSurpriseDuel(room,challenge,true))return callback?.({ok:false,error:'Elegí un desafío válido y asegurate de tener dos participantes conectados.'});
    callback?.({ok:true});broadcast(room);
  });
  socket.on('host:update-room', (patch, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id) return callback?.({ ok: false, error: 'Solo el presentador puede controlar la sala.' });
    for (const key of ['stage', 'questionNumber', 'question', 'totalQuestions', 'secondsSetting', 'secondsLeft', 'revealedCount', 'pointsPerCorrect']) {
      if (Object.hasOwn(patch || {}, key)) room[key] = patch[key];
    }
    if (patch?.stage === 'question') { room.tieBreakOrder = []; room.questionStartedAt = Date.now(); for (const player of room.players.values()) { player.answer = null; player.answerTime = null; } }
    if (patch?.stage === 'welcome' && patch?.questionNumber === 1) {
      clearDuelTimers(room);
      if (room.categoryState?.voteTimer) clearTimeout(room.categoryState.voteTimer);
      room.categoryState = null;
      room.duel=null; room.duelResult=null; room.duelUsed=false; room.duelOffer=false;
      room.tieBreaker=null; room.tieBreakResult=null; room.tieBreakOrder=[];
      room.question=null; room.revealedCount=0; room.secondsLeft=room.secondsSetting;
      room.scoredQuestionNumber = 0;
      for (const player of room.players.values()) { player.points = 0; player.answer = null; }
    }
    if (patch?.stage === 'score' && room.scoredQuestionNumber !== room.questionNumber) {
      const scoreChanges=[];
      for (const player of room.players.values()) { const from=Number(player.points)||0;const correctIndex=Number(room.question?.correct);const hasAnswer=player.answer!==null&&player.answer!==undefined;const answerIndex=Number(player.answer);const validCorrectIndex=Number.isInteger(correctIndex)&&correctIndex>=0&&correctIndex<=3;const validAnswer=hasAnswer&&Number.isInteger(answerIndex)&&answerIndex>=0&&answerIndex<=3;if(validCorrectIndex&&validAnswer&&answerIndex===correctIndex)player.points+=Number(room.pointsPerCorrect||100);if(player.points!==from)scoreChanges.push({id:player.id,from,to:player.points});}
      room.scoreAnimation={id:crypto.randomUUID(),startedAt:Date.now(),changes:scoreChanges};
      room.scoredQuestionNumber = room.questionNumber;
    }
    if(patch?.stage==='score'&&room.scoredQuestionNumber===room.questionNumber&&!room.duel)room.duelOffer=true;
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:start-tiebreaker', ({ playerIds }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id) return callback?.({ ok: false, error: 'Solo el presentador puede iniciar el desempate.' });
    const ids = [...new Set((playerIds || []).filter(id => room.players.has(id)))];
    if (ids.length < 2) return callback?.({ ok: false, error: 'Se necesitan dos participantes.' });
    room.tieBreakResult = null;
    room.tieBreaker = { id: crypto.randomUUID(), playerIds: ids.slice(0,2), remainingPlayerIds: ids.slice(2), choices: {}, round: 1, eliminatedGroups: [], returnStage: room.stage, message: ids.length>2 ? 'Primer enfrentamiento: juegan dos participantes.' : 'Elijan piedra, papel o tijera.' };
    room.stage = 'tiebreaker'; callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:cancel-tiebreaker', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id || room.stage !== 'tiebreaker' || !room.tieBreaker) return callback?.({ ok: false, error: 'No hay un desempate activo.' });
    const returnStage = room.tieBreaker.returnStage || 'score';
    room.tieBreaker = null;
    room.tieBreakResult = null;
    room.tieBreakOrder = [];
    room.stage = returnStage;
    callback?.({ ok: true });
    broadcast(room);
  });
  socket.on('host:resolve-tiebreaker', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), tie = room?.tieBreaker;
    if (!room || room.hostId !== socket.id || room.stage !== 'tiebreaker' || !tie) return callback?.({ ok: false, error: 'No hay desempate activo.' });
    const [firstId, secondId] = tie.playerIds;
    if (!firstId || !secondId) return callback?.({ok:false,error:'El enfrentamiento necesita dos participantes.'});
    const firstChoice = tie.choices[firstId], secondChoice = tie.choices[secondId];
    if (!firstChoice && !secondChoice) { tie.round++; tie.choices = {}; tie.message = 'Nadie jugó. ¡Se repite el enfrentamiento!'; }
    else if (firstChoice && secondChoice && firstChoice === secondChoice) { tie.round++; tie.choices = {}; tie.message = '¡Empate! Los dos vuelven a jugar.'; }
    else {
      let winnerId, loserId;
      if (!firstChoice) { winnerId = secondId; loserId = firstId; }
      else if (!secondChoice) { winnerId = firstId; loserId = secondId; }
      else { const beats = { piedra: 'tijera', tijera: 'papel', papel: 'piedra' }; winnerId = beats[firstChoice] === secondChoice ? firstId : secondId; loserId = winnerId === firstId ? secondId : firstId; }
      tie.eliminatedGroups.unshift([loserId]);
      const nextOpponent = (tie.remainingPlayerIds || []).shift();
      if (nextOpponent) {
        tie.playerIds = [winnerId, nextOpponent]; tie.choices = {}; tie.round++;
        tie.message = 'Siguiente enfrentamiento: ' + (room.players.get(winnerId)?.name || 'Ganador') + ' contra ' + (room.players.get(nextOpponent)?.name || 'participante') + '.';
      } else {
        room.tieBreakOrder = [winnerId, ...tie.eliminatedGroups.flat()];
        const winner = room.players.get(winnerId); if (winner) winner.points = (Number(winner.points) || 0) + 100;
        room.tieBreakResult = { winnerId, bonusPoints: 100, playerIds: [firstId, secondId], choices: { ...tie.choices }, round: tie.round, returnStage: tie.returnStage };
        room.stage = 'tiebreaker-result'; room.tieBreaker = null;
      }
    }
    callback?.({ ok: true, finished: !room.tieBreaker }); broadcast(room);
  });
  socket.on('host:continue-after-tiebreaker', (_payload, callback) => {
    const room = rooms.get(socketRooms.get(socket.id)), result = room?.tieBreakResult;
    if (!room || room.hostId !== socket.id || room.stage !== 'tiebreaker-result' || !result) return callback?.({ ok: false, error: 'No hay un resultado de desempate pendiente.' });
    room.stage = result.returnStage || 'score'; room.tieBreakResult = null; callback?.({ ok: true }); broadcast(room);
  });
  socket.on('disconnect', () => {
    const code = socketRooms.get(socket.id), playerId = socketPlayers.get(socket.id);
    socketRooms.delete(socket.id); socketPlayers.delete(socket.id);
    const room = rooms.get(code); if (!room) return;
    if (room.hostId === socket.id) { if (room.categoryState?.voteTimer) clearTimeout(room.categoryState.voteTimer); clearDuelTimers(room); io.to(code).emit('room:closed'); rooms.delete(code); return; }
    const player = room.players.get(playerId);
    if (player && player.socketId === socket.id) {
      player.online = false; player.socketId = null; player.lastSeen = Date.now(); room.lastDisconnectedName = player.name;
      if (room.stage === 'category-choice' && room.categoryState?.selectedPlayerId === player.id) beginCategorySpin(room);
      if (room.stage === 'category-vote' && room.categoryState) {
        const onlineIds = [...room.players.values()].filter(item => item.online).map(item => item.id);
        if (onlineIds.length && onlineIds.every(id => Object.hasOwn(room.categoryState.votes, id))) resolveCategoryVote(room);
      }
      broadcast(room);
    }
  });
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    let changed = false;
    for (const player of room.players.values()) if (player.online && !player.npc && now - player.lastSeen > 4500) { player.online = false; player.socketId = null; changed = true; }
    if (changed && room.stage === 'category-choice' && room.categoryState?.selectedPlayerId) {
      const selected = room.players.get(room.categoryState.selectedPlayerId);
      if (!selected?.online) beginCategorySpin(room);
    }
    if (changed && room.stage === 'category-vote' && room.categoryState) {
      const onlineIds = [...room.players.values()].filter(player => player.online).map(player => player.id);
      if (onlineIds.length && onlineIds.every(id => Object.hasOwn(room.categoryState.votes, id))) resolveCategoryVote(room);
    }
    if (changed) broadcast(room);
  }
}, 2000);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log('\n🎄 NAVIDAD - servidor local iniciado');
  console.log(`Computadora: http://localhost:${PORT}`);
  for (const address of getAddresses()) console.log(`Celulares:   http://${address}:${PORT}`);
  console.log('Las preguntas y los archivos se guardan en la carpeta data.\n');
});
