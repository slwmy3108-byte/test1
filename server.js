const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

// אתחול פיירבייס
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const io = require('socket.io')(3000, {
    cors: { origin: "*" },
    host: '0.0.0.0'
});

// --- זיכרון השרת: שמירת 50 ההודעות האחרונות ---
let messagesHistory = []; 

console.log("Server is running with History & Notifications");

io.on('connection', (socket) => {
    console.log("New connection: " + socket.id);

    // ברגע שמשתמש מתחבר, שלח לו את כל ההיסטוריה השמורה
    socket.emit('load_history', messagesHistory);

    socket.on('new_message', (messageData) => {
        console.log(`[LOG] message from: ${messageData.userName || 'unknown'}: ${messageData.text}`);

        // הכנת האובייקט האנונימי
        const anonymousData = { 
            text: messageData.text, 
            userName: "Anonymous User",
            isMe: false 
        };

        // הוספה להיסטוריה ושמירה על מקסימום 50 הודעות
        messagesHistory.push(anonymousData);
        if (messagesHistory.length > 50) {
            messagesHistory.shift(); // מוחק את ההודעה הכי ישנה
        }

        // שליחה בזמן אמת לכל מי שמחובר
        socket.broadcast.emit('receive_message', anonymousData);

        // שליחת התראה למי שהאפליקציה אצלו סגורה
        const fcmMessage = {
            notification: {
                title: 'הודעה חדשה באנונימוס',
                body: messageData.text
            },
            topic: 'all_users'
        };

        admin.messaging().send(fcmMessage)
            .then((response) => console.log('Notification sent:', response))
            .catch((error) => console.log('Error sending notification:', error));
    });

    socket.on('disconnect', () => {
        console.log("User disconnected: " + socket.id);
    });
});
