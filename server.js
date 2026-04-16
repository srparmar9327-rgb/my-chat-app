// --- SERVER CODE (server.js) ---
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
app.use(express.json());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// 1. Settings (Inhe badlein)
const JWT_SECRET = "MERA_SECRET_KEY_123";
const MONGO_URI = "mongodb://localhost:27017/chatApp"; // Apni MongoDB link yaha dalein

// 2. Database Models
const User = mongoose.model('User', {
    username: { type: String, unique: true },
    password: { type: String }
});

const Message = mongoose.model('Message', {
    sender: String,
    receiver: String,
    text: String,
    time: { type: Date, default: Date.now }
});

// 3. Auth API
app.post('/register', async (req, res) => {
    const hashed = await bcrypt.hash(req.body.password, 10);
    try {
        await User.create({ username: req.body.username, password: hashed });
        res.json({ message: "Success" });
    } catch (e) { res.status(400).send("User exists"); }
});

app.post('/login', async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (user && await bcrypt.compare(req.body.password, user.password)) {
        const token = jwt.sign({ username: user.username }, JWT_SECRET);
        res.json({ token });
    } else { res.status(401).send("Invalid"); }
});

// 4. Real-time Chat Logic
io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) return next(new Error("Auth Error"));
        socket.user = decoded;
        next();
    });
});

io.on('connection', (socket) => {
    socket.join(socket.user.username);
    console.log(socket.user.username + " is online");

    socket.on('send_msg', async (data) => {
        const msg = new Message({ sender: socket.user.username, receiver: data.to, text: data.text });
        await msg.save();
        io.to(data.to).emit('new_msg', msg); // Receiver ko bhejo
    });
});

server.listen(3000, () => console.log("Server running on port 3000"));
