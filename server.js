const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'view'));
app.use(express.static('public'));

let rooms = {}; // room data

// Lobby page
app.get('/', (req, res) => {
    res.render('index'); // form to enter name / room / create room
});

// Game page
app.get('/game', (req, res) => {
    let { name, room, create } = req.query;

    if(create){ // create new room
        room = Math.floor(1000 + Math.random() * 9000); // random 4-digit room
        return res.redirect(`/game?name=${encodeURIComponent(name)}&room=${room}`);
    }

    if(!rooms[room]){
        rooms[room] = {
            board: Array(9).fill(null),
            currentPlayer: 'P1',
            placed: { P1: 0, P2: 0 },
            gameOver: false,
            players: {}
        };
    }

    // Assign side
    let side;
    const playerNames = Object.keys(rooms[room].players);
    if(playerNames.length === 0){
        side = 'P1';
    } else if(playerNames.length === 1){
        side = 'P2';
    } else {
        return res.send("Room full!"); // Only 2 players
    }

    rooms[room].players[side] = name;

    res.render('game', { name, room, side });
});

// Socket.io
io.on('connection', socket => {
    console.log('New player connected:', socket.id);

    socket.on('joinRoom', ({ room, name }) => {
        socket.join(room);

        // Send game state
        if(rooms[room]){
            io.in(room).emit('updatePlayers', rooms[room].players);
            socket.emit('loadGame', rooms[room]);
        }
    });

    socket.on('makeMove', ({ room, board, currentPlayer, placed, gameOver }) => {
        if(rooms[room]){
            rooms[room].board = board;
            rooms[room].currentPlayer = currentPlayer;
            rooms[room].placed = placed;
            rooms[room].gameOver = gameOver;
            io.in(room).emit('updateGame', rooms[room]);
        }
    });

    socket.on('restartGame', (room) => {
        if(rooms[room]){
            rooms[room].board = Array(9).fill(null);
            rooms[room].currentPlayer = 'P1';
            rooms[room].placed = { P1:0, P2:0 };
            rooms[room].gameOver = false;
            io.in(room).emit('loadGame', rooms[room]);
        }
    });

    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);
        // optional: remove from rooms
    });
});

http.listen(3000, () => console.log('Server running on http://localhost:3000'));
