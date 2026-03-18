const admin = require('firebase-admin');
// טעינת המפתח הסודי - וודא שהשם תואם בדיוק לקובץ בתיקייה!
const serviceAccount = require("./serviceAccountKey.json");

// אתחול פיירבייס בשרת
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const io = require('socket.io')(3000, {
    cors: { origin: "*" },
    host: '0.0.0.0'
});

console.log("Server is running with Firebase Notifications");

io.on('connection', (socket) => {
    console.log("identify connection, new user: " + socket.id);

    socket.on('new_message', (messageData) => {
        console.log(`[LOG] message from: ${messageData.userName || 'unknown'} (ID: ${socket.id}): ${messageData.text}`);

        // 1. הכנת ההודעה האנונימית ל-Socket (למי שאפליקציה פתוחה אצלו)
        const anonymousData = { 
            text: messageData.text, 
            userName: "Anonymous User",
            isMe: false 
        };

        // שליחה לכולם ב-Socket
        socket.broadcast.emit('receive_message', anonymousData);

        // 2. שליחת התראה (Push Notification) למי שהאפליקציה סגורה אצלו
        const fcmMessage = {
            notification: {
                title: 'הודעה חדשה באנונימוס',
                body: messageData.text // הטקסט של ההודעה יופיע בהתראה
            },
            topic: 'all_users' // זה ישלח לכל מי שנרשם לנושא הזה באפליקציה
        };

        admin.messaging().send(fcmMessage)
            .then((response) => {
                console.log('Successfully sent notification:', response);
            })
            .catch((error) => {
                console.log('Error sending notification:', error);
            });
    });

    socket.on('disconnect', () => {
        console.log("user logout: " + socket.id);
    });
});