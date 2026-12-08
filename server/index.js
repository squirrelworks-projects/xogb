import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
// socketIO
import { Server } from 'socket.io';
import { registerGameHandlers } from './game.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

registerGameHandlers(io);

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.resolve(import.meta.dirname, '../dist')));
}

const PORT = process.env.PORT ?? 3000;
httpServer.listen(PORT, () => console.log(`Server kører på http://localhost:${PORT}`));