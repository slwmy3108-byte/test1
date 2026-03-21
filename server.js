const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// יצירת שרת HTTP בסיסי שיודע לענות ל-Cron-job
const http = require('http');
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
    // זה החלק שפותר את ה-404: כשה-Cron-job נכנס ללינק, הוא מקבל תשובה 200
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Server is up and running!');
});

// חיבור ה-Socket.io לשרת ה-HTTP שיצרנו
const io = require('socket.io')(server, {
    cors: { origin: "*" }
});

let messagesHistory = []; 

console.log(`Server is running on port ${PORT}`);

io.on('connection', (socket) => {
    const clientIp = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    console.log(`🟢 New connection! IP: ${clientIp} | Socket ID: ${socket.id}`);

    socket.emit('load_history', messagesHistory);

    socket.on('new_message', (messageData) => {
        console.log(`💬 Message from IP ${clientIp}: "${messageData.text}"`);

        const messageToBroadcast = { 
    text: messageData.text, 
    userName: messageData.userName || "Guest", // הוספנו "Guest" כברירת מחדל ליתר ביטחון
    isMe: false 
};

        messagesHistory.push(messageToBroadcast);
        if (messagesHistory.length > 250) messagesHistory.shift();

        socket.broadcast.emit('receive_message', messageToBroadcast);

        const fcmMessage = {
            notification: {
                title: `הודעה חדשה מ-${messageData.userName}`,
                body: messageData.text
            },
            topic: 'all_users',
            data: {
                senderId: socket.id 
            }
        };

        admin.messaging().send(fcmMessage)
            .then((response) => console.log('✅ Notification sent'))
            .catch((error) => console.log('❌ Error sending notification:', error));
    });

    socket.on('disconnect', () => {
        console.log(`🔴 User disconnected! IP: ${clientIp}`);
    });
});

// חשוב: השרת מאזין כאן
server.listen(PORT, () => {
    console.log(`Listening on ${PORT}`);
});
