import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: true }, maxHttpBufferSize: 1e6 });
const PORT = Number(process.env.PORT || 3001);
const rooms = new Map();
const socketRooms = new Map();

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
    code: room.code,
    stage: room.stage,
    questionNumber: room.questionNumber,
    question: room.question,
    secondsSetting: room.secondsSetting,
    secondsLeft: room.secondsLeft,
    revealedCount: room.revealedCount,
    players: [...room.players.values()].map(({ id, name, avatar, answer, points }) => ({ id, name, avatar, answer, points })),
    answersReceived: [...room.players.values()].filter(player => player.answer !== null).length
  };
}
function broadcast(room) {
  io.to(room.code).emit('room:state', publicRoom(room));
}

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'NAVIDAD', addresses: getAddresses(), port: PORT }));
app.use(express.static(path.join(__dirname, '..', 'dist')));
app.get('*', (_req, res, next) => {
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'), error => error && next());
});

io.on('connection', socket => {
  socket.on('host:create-room', (_payload, callback) => {
    const code = makeCode();
    const room = {
      code, hostId: socket.id, stage: 'welcome', questionNumber: 1,
      question: null, secondsSetting: 30, secondsLeft: 30, revealedCount: 0,
      players: new Map()
    };
    rooms.set(code, room);
    socket.join(code);
    socketRooms.set(socket.id, code);
    callback?.({ ok: true, room: publicRoom(room), addresses: getAddresses(), port: PORT });
  });

  socket.on('player:join', ({ code, name, avatar }, callback) => {
    const room = rooms.get(String(code || '').toUpperCase());
    if (!room) return callback?.({ ok: false, error: 'No encontramos esa sala. Revisá el código o el QR.' });
    const cleanName = String(name || '').trim().slice(0, 24);
    if (!cleanName) return callback?.({ ok: false, error: 'Escribí tu nombre para ingresar.' });
    const player = { id: socket.id, name: cleanName, avatar: String(avatar || '😀'), answer: null, points: 0 };
    room.players.set(socket.id, player);
    socket.join(room.code);
    socketRooms.set(socket.id, room.code);
    callback?.({ ok: true, playerId: socket.id, room: publicRoom(room) });
    broadcast(room);
  });

  socket.on('player:answer', ({ answer }, callback) => {
    const code = socketRooms.get(socket.id);
    const room = rooms.get(code);
    const player = room?.players.get(socket.id);
    if (!player || room.stage !== 'question') return callback?.({ ok: false, error: 'La pregunta está cerrada.' });
    if (!Number.isInteger(answer) || answer < 0 || answer > 3) return callback?.({ ok: false, error: 'Respuesta inválida.' });
    player.answer = answer;
    callback?.({ ok: true });
    broadcast(room);
  });

  socket.on('host:update-room', (patch, callback) => {
    const code = socketRooms.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return callback?.({ ok: false, error: 'Solo el presentador puede controlar la sala.' });
    const allowed = ['stage', 'questionNumber', 'question', 'secondsSetting', 'secondsLeft', 'revealedCount'];
    for (const key of allowed) if (Object.hasOwn(patch || {}, key)) room[key] = patch[key];
    if (patch?.stage === 'question') {
      for (const player of room.players.values()) player.answer = null;
    }
    callback?.({ ok: true });
    broadcast(room);
  });

  socket.on('disconnect', () => {
    const code = socketRooms.get(socket.id);
    socketRooms.delete(socket.id);
    const room = rooms.get(code);
    if (!room) return;
    if (room.hostId === socket.id) {
      io.to(code).emit('room:closed');
      rooms.delete(code);
      return;
    }
    room.players.delete(socket.id);
    broadcast(room);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log('\n🎄 NAVIDAD - servidor local iniciado');
  console.log(`Computadora: http://localhost:${PORT}`);
  for (const address of getAddresses()) console.log(`Celulares:   http://${address}:${PORT}`);
  console.log('Asegurate de conectar todos los dispositivos a la misma red Wi-Fi.\n');
});
