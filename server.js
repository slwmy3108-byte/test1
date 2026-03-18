const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// תיקון חשוב ל-Render: השרת חייב להאזין לפורט ש-Render מקצה לו, או ל-3000 במחשב המקומי
const PORT = process.env.PORT || 3000;
const io = require('socket.io')(PORT, {
    cors: { origin: "*" }
});

let messagesHistory = []; 

console.log(`Server is running on port ${PORT} - No self-notifications mode`);

io.on('connection', (socket) => {
    // --- תפיסת ה-IP של המשתמש (עובד גם דרך השרתים של Render) ---
    const clientIp = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    
    // הדפסה ללוג כשמישהו מתחבר
    console.log(`🟢 New connection! IP: ${clientIp} | Socket ID: ${socket.id}`);

    socket.emit('load_history', messagesHistory);

    socket.on('new_message', (messageData) => {
        // הדפסה ללוג של ההודעה יחד עם ה-IP של מי ששלח אותה!
        console.log(`💬 Message from IP ${clientIp}: "${messageData.text}"`);

        const anonymousData = { 
            text: messageData.text, 
            userName: "Anonymous User",
            isMe: false 
        };

        messagesHistory.push(anonymousData);
        if (messagesHistory.length > 250) messagesHistory.shift();

        // שליחה ב-Socket לכולם חוץ מהשולח
        socket.broadcast.emit('receive_message', anonymousData);

        // שליחת התראה ל-FCM
        const fcmMessage = {
            notification: {
                title: 'הודעה חדשה באנונימוס',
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
        // הדפסה ללוג כשמישהו מתנתק
        console.log(`🔴 User disconnected! IP: ${clientIp} | Socket ID: ${socket.id}`);
    });
});
