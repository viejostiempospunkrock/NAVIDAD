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
fs.mkdirSync(mediaDir, { recursive: true });
const questionsFile = path.join(dataDir, 'questions.json');
if (!fs.existsSync(questionsFile)) fs.writeFileSync(questionsFile, '[]', 'utf8');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: true }, maxHttpBufferSize: 1e6 });
const PORT = Number(process.env.PORT || 3001);
const rooms = new Map();
const socketRooms = new Map();
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, mediaDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, crypto.randomUUID() + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /^(image\/(jpeg|png|webp|gif)|audio\/(mpeg|mp3|wav|ogg|webm|mp4|aac|x-wav))$/i;
    cb(allowed.test(file.mimetype) ? null : new Error('Formato de archivo no admitido.'), allowed.test(file.mimetype));
  }
});

function readQuestions() {
  try { return JSON.parse(fs.readFileSync(questionsFile, 'utf8')); }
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
  return {
    code: room.code, stage: room.stage, questionNumber: room.questionNumber,
    question: room.question, secondsSetting: room.secondsSetting,
    secondsLeft: room.secondsLeft, revealedCount: room.revealedCount,
    players: [...room.players.values()].map(({ id, name, avatar, answer, points, action }) => ({ id, name, avatar, answer, points, action })),
    answersReceived: [...room.players.values()].filter(player => player.answer !== null).length
  };
}
function broadcast(room) { io.to(room.code).emit('room:state', publicRoom(room)); }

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
    const room = { code, hostId: socket.id, stage: 'welcome', questionNumber: 1, question: null, secondsSetting: 30, secondsLeft: 30, revealedCount: 0, pointsPerCorrect: 100, scoredQuestionNumber: 0, players: new Map() };
    rooms.set(code, room); socket.join(code); socketRooms.set(socket.id, code);
    callback?.({ ok: true, room: publicRoom(room), addresses: getAddresses(), port: PORT });
  });
  socket.on('player:join', ({ code, name, avatar }, callback) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room) return callback?.({ ok: false, error: 'No encontramos esa sala. Revisá el código o el QR.' });
    const cleanName = String(name || '').trim().slice(0, 24);
    if (!cleanName) return callback?.({ ok: false, error: 'Escribí tu nombre para ingresar.' });
    if (room.players.size >= 20) return callback?.({ ok: false, error: 'La sala ya está completa (20 participantes).' });
    room.players.set(socket.id, { id: socket.id, name: cleanName, avatar: String(avatar || '😀'), answer: null, points: 0, action: 'wave' });
    socket.join(room.code); socketRooms.set(socket.id, room.code);
    callback?.({ ok: true, playerId: socket.id, room: publicRoom(room) }); broadcast(room);
  });
  socket.on('player:action', ({ action }) => {
    const room = rooms.get(socketRooms.get(socket.id));
    const player = room?.players.get(socket.id);
    if (!player) return;
    if (['dance', 'wave', 'jump', 'heart'].includes(action)) player.action = action;
    broadcast(room);
  });
  socket.on('player:answer', ({ answer }, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    const player = room?.players.get(socket.id);
    if (!player || room.stage !== 'question') return callback?.({ ok: false, error: 'La pregunta está cerrada.' });
    if (!Number.isInteger(answer) || answer < 0 || answer > 3) return callback?.({ ok: false, error: 'Respuesta inválida.' });
    player.answer = answer; callback?.({ ok: true }); broadcast(room);
  });
  socket.on('host:update-room', (patch, callback) => {
    const room = rooms.get(socketRooms.get(socket.id));
    if (!room || room.hostId !== socket.id) return callback?.({ ok: false, error: 'Solo el presentador puede controlar la sala.' });
    for (const key of ['stage', 'questionNumber', 'question', 'secondsSetting', 'secondsLeft', 'revealedCount', 'pointsPerCorrect']) {
      if (Object.hasOwn(patch || {}, key)) room[key] = patch[key];
    }
    if (patch?.stage === 'question') for (const player of room.players.values()) player.answer = null;
    if (patch?.stage === 'welcome' && patch?.questionNumber === 1) {
      room.scoredQuestionNumber = 0;
      for (const player of room.players.values()) { player.points = 0; player.answer = null; }
    }
    if (patch?.stage === 'score' && room.scoredQuestionNumber !== room.questionNumber) {
      for (const player of room.players.values()) if (player.answer === room.question?.correct) player.points += Number(room.pointsPerCorrect || 100);
      room.scoredQuestionNumber = room.questionNumber;
    }
    callback?.({ ok: true }); broadcast(room);
  });
  socket.on('disconnect', () => {
    const code = socketRooms.get(socket.id); socketRooms.delete(socket.id);
    const room = rooms.get(code); if (!room) return;
    if (room.hostId === socket.id) { io.to(code).emit('room:closed'); rooms.delete(code); return; }
    room.players.delete(socket.id); broadcast(room);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log('\n🎄 NAVIDAD - servidor local iniciado');
  console.log(`Computadora: http://localhost:${PORT}`);
  for (const address of getAddresses()) console.log(`Celulares:   http://${address}:${PORT}`);
  console.log('Las preguntas y los archivos se guardan en la carpeta data.\n');
});
