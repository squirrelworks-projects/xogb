import './style.css';
import { io } from 'socket.io-client';

const $ = (sel) => document.querySelector(sel);
const socket = io(); // samme host som siden – Vite proxy'er /socket.io i dev

let code = null;  // spilkoden
let mark = null;  // 'X' eller 'O'

// --- Lobby ---
function enterGame(res) {
  if (res.error) return ($('#lobby-error').textContent = res.error);
  code = res.code;
  mark = res.mark;
  $('#code').textContent = code;
  $('#lobby-view').hidden = true;
  $('#game-view').hidden = false;
}

$('#create-btn').addEventListener('click', () => {
  socket.emit('game:create', { name: $('#name').value.trim() }, enterGame);
});

$('#join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const joinCode = new FormData(e.target).get('code');
  socket.emit('game:join', { code: joinCode, name: $('#name').value.trim() }, enterGame);
});

// --- Brættet ---
const cells = Array.from({ length: 9 }, (_, i) => {
  const cell = document.createElement('button');
  cell.className = 'cell';
  cell.dataset.index = i;
  $('#board').append(cell);
  return cell;
});

$('#board').addEventListener('click', (e) => {
  const index = Number(e.target.closest('.cell')?.dataset.index);
  if (Number.isNaN(index)) return;
  $('#game-error').textContent = '';
  socket.emit('game:move', { code, index }, (res) => {
    if (res.error) $('#game-error').textContent = res.error;
  });
});

function statusText(s) {
  if (!s.names.O) return 'Venter på modstander … Del koden';
  if (s.winner === 'draw') return 'Uafgjort';
  if (s.winner) return `${s.names[s.winner]} (${s.winner}) vandt!`;
  return s.turn === mark ? 'Din tur' : `${s.names[s.turn]}s tur`;
}

socket.on('game:state', (s) => {
  if (s.code !== code) return;
  s.board.forEach((value, i) => {
    cells[i].textContent = value ?? '';
    cells[i].className = `cell ${value ?? ''}`;
    cells[i].disabled = value !== null || s.winner !== null || s.turn !== mark || !s.names.O;
  });
  $('#status').textContent = statusText(s);
  $('#restart-btn').hidden = s.winner === null;
});

$('#restart-btn').addEventListener('click', () => socket.emit('game:restart', { code }));

socket.on('game:left', ({ name }) => {
  $('#status').textContent = `${name} har forladt spillet. Genindlæs for et nyt spil`;
  cells.forEach((cell) => (cell.disabled = true));
  $('#restart-btn').hidden = true;
});