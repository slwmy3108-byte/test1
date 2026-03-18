const admin = require('firebase-admin');
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const io = require('socket.io')(3000, {
    cors: { origin: "*" },
    host: '0.0.0.0'
});

let messagesHistory = []; 

console.log("Server is running - No self-notifications mode");

io.on('connection', (socket) => {
    console.log("New connection: " + socket.id);

    socket.emit('load_history', messagesHistory);

    socket.on('new_message', (messageData) => {
        const anonymousData = { 
            text: messageData.text, 
            userName: "Anonymous User",
            isMe: false 
        };

        messagesHistory.push(anonymousData);
        if (messagesHistory.length > 250) messagesHistory.shift();

        // שליחה ב-Socket לכולם חוץ מהשולח (זה כבר עובד אצלך)
        socket.broadcast.emit('receive_message', anonymousData);

        // שליחת התראה ל-FCM
        const fcmMessage = {
            notification: {
                title: 'הודעה חדשה באנונימוס',
                body: messageData.text
            },
            topic: 'all_users',
            // הוספת מזהה ייחודי ב-Data כדי שהאפליקציה תוכל לסנן אם תרצה בעתיד
            data: {
                senderId: socket.id 
            }
        };

        admin.messaging().send(fcmMessage)
            .then((response) => console.log('Notification sent'))
            .catch((error) => console.log('Error:', error));
    });

    socket.on('disconnect', () => {
        console.log("User disconnected: " + socket.id);
    });
});
