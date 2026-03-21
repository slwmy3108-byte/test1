const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const http = require('http');
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Server is up and running!');
});

const io = require('socket.io')(server, {
    cors: { origin: "*" }
});

let messagesHistory = []; 

io.on('connection', (socket) => {
    const clientIp = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    console.log(`🟢 New connection! IP: ${clientIp}`);

    // שליחת ההיסטוריה (כולל תמונות) למשתמש החדש
    socket.emit('load_history', messagesHistory);

    socket.on('new_message', (messageData) => {
        const isImage = !!messageData.image; 
        const userName = messageData.userName || "Guest";
        
        console.log(`💬 Message from ${userName}: ${isImage ? "[Image]" : messageData.text}`);

        const messageToBroadcast = { 
            userName: userName,
            isMe: false 
        };

        // הוספת התוכן המתאים (תמונה או טקסט)
        if (isImage) {
            messageToBroadcast.image = messageData.image;
        } else {
            messageToBroadcast.text = messageData.text;
        }

        messagesHistory.push(messageToBroadcast);
        if (messagesHistory.length > 250) messagesHistory.shift();

        // שליחה לכולם
        socket.broadcast.emit('receive_message', messageToBroadcast);

        // התראה (FCM)
        const fcmMessage = {
            notification: {
                title: `הודעה חדשה מ-${userName}`,
                body: isImage ? "🖼️ שלח/ה תמונה" : messageData.text
            },
            topic: 'all_users',
            data: { senderId: socket.id }
        };

        admin.messaging().send(fcmMessage)
            .catch((error) => console.log('❌ FCM Error:', error));
    });

    socket.on('disconnect', () => {
        console.log(`🔴 User disconnected`);
    });
});

server.listen(PORT, () => {
    console.log(`Listening on ${PORT}`);
});
