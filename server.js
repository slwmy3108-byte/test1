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

// עדכון הגדרות ה-Socket.io לקבלת קבצים גדולים יותר (תמונות)
const io = require('socket.io')(server, {
    cors: { origin: "*" },
    maxHttpBufferSize: 1e7 // מאפשר הודעות עד גודל של 10MB (10,000,000 bytes)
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
        // שומרים רק את 250 ההודעות האחרונות כדי לא להעמיס על הזיכרון של Render
        if (messagesHistory.length > 250) messagesHistory.shift();

        // שליחה לכולם (מלבד השולח)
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
