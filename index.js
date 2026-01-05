const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();
const morgan = require('morgan');

const configureDB = require('./config/db');
const userCltr = require('./app/controller/user-controller');
const petCltr = require('./app/controller/pet-controller');
const activityCltr = require('./app/controller/activity-controller');
const notificationCltr = require('./app/controller/notification-controller');
const stripeCltr = require('./app/controller/stripe-controller');
const subscriptionCltr = require('./app/controller/subscription-controller');
const adminCltr = require('./app/controller/admin-controller');
const { protect, isAdmin } = require('./app/middleware/auth');

const port = process.env.PORT || 3030;
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST']
    }
});

app.use(cors());
app.use(morgan("combined"));
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

configureDB();

//routes
app.post('/api/register', userCltr.register);
app.post('/api/login', userCltr.login);
//protected route
app.get('/api/account', protect, userCltr.account);
app.get('/api/users/:id', protect, userCltr.list);
app.put('/api/users/:id', protect, userCltr.editUser);

app.post('/api/pets', protect, petCltr.create);
app.get('/api/pets', protect, petCltr.list);
app.get('/api/pets/:id', protect, petCltr.search);  //give pet id as param and user token
app.put('/api/pets/:id', protect, petCltr.editPet);
app.delete('/api/pets/:id', protect, petCltr.deletePet);

app.post('/api/activity', protect, activityCltr.create);
app.get('/api/activity/pet/:petId', protect, activityCltr.searchWithinPet);
app.get('/api/activity/:id', protect, activityCltr.search); //give activity id

app.post('/api/notifications', protect, notificationCltr.create);
app.get('/api/notifications', protect, notificationCltr.list);
app.put('/api/notifications/:id/read', protect, notificationCltr.editReadStatus);
app.put('/api/notifications/mark-all-read', protect, notificationCltr.markAllRead);

app.post('/api/stripe/create-checkout-session', protect, stripeCltr.createCheckoutSession);
app.post('/api/stripe/webhooks', express.raw({ type: 'application/json' }), stripeCltr.webhooks);
app.get('/api/stripe/subscription-status', protect, stripeCltr.subscriptionStatus);
app.post('/api/stripe/cancel-subscription', protect, stripeCltr.cancelSubscription);

app.get('/api/my-subscription', protect, subscriptionCltr.mySubscription);
app.get('/api/subscription/:id', protect, subscriptionCltr.getById);

//admin routes
app.get('/api/admin/users', protect, isAdmin, adminCltr.listAllUsers);
app.get('/api/admin/users/:id', protect, isAdmin, adminCltr.userById);
app.put('/api/admin/users/:id', protect, isAdmin, adminCltr.updateUser);
app.delete('/api/admin/users/:id', protect, isAdmin, adminCltr.deleteUser);
app.patch('/api/admin/users/:id/toggle-active', protect, isAdmin, adminCltr.toggleActivation);

app.get('/api/admin/dashboard/stats', protect, isAdmin, adminCltr.dashboardStats);

app.get('/api/admin/pets', protect, isAdmin, adminCltr.listAllPets);
app.delete('/api/admin/pets/:id', protect, isAdmin, adminCltr.deletePet);

app.get('/api/admin/activities', protect, isAdmin, adminCltr.listAllActivities);
app.get('/api/admin/activities/stats', protect, isAdmin, adminCltr.activityStats);

app.get('/api/admin/subscriptions', protect, isAdmin, adminCltr.listAllSubscriptions);
app.get('/api/admin/subscriptions/stats', protect, isAdmin, adminCltr.subscriptionStats);
app.post('/api/admin/subscriptions/:id/cancel', protect, isAdmin, adminCltr.cancelSubscription);

app.get('/api/admin/notifications', protect, isAdmin, adminCltr.listAllNotifications);
app.post('/api/admin/notifications/broadcast', protect, isAdmin, adminCltr.broadcastNotification);

app.get('/api/admin/logs/activities', protect, isAdmin, adminCltr.systemActivityLogs);


//webRTC signalling and Socket.io
const rooms = new Map();
const userSockets = new Map();

io.on('connection', (socket) => {
    console.log('New client connected', socket.id);

    socket.on('join-room', ({ roomId, userId, stationType }) => {
        socket.join(roomId);
        if(!rooms.has(roomId)){
            rooms.set(roomId, { person: null, dog: null });
        }
        const room = rooms.get(roomId);
        if(stationType == 'person'){
            room.person = socket.id;
        }else if( stationType == 'dog'){
            room.dog = socket.id;
        }
        userSockets.set(socket.id, { userId, roomId, stationType });

        socket.to(roomId).emit('user-joined', { userId, stationType, socketId: socket.id });
        console.log(`user ${userId} joined room ${roomId} as ${stationType}`);
    });

    socket.on('offer', ({ roomId, offer, targetStation}) => {
        const room = rooms.get(roomId);
        if(room){
            const targetSocket = targetStation === 'person' ? room.person : room.dog;
            if(targetSocket){
                io.to(targetSocket).emit('offer', { offer, senderId: socket.id });
            }
        }
    });

    socket.on('answer', ({ roomId, answer, targetSocket }) => {
        io.to(targetSocket).emit('answer', { answer, senderId: socket.id });
    });

    socket.on('ice-candidate', ({ roomId, candidate, targetSocket }) => {
        io.to(targetSocket).emit('ice-candidate', { candidate, senderId: socket.id });
    });

    socket.on('send-notification',({ roomId, notification}) => {
        const room = rooms.get(roomId);
        if(room && room.person){
            io.to(room.person).emit('pet-alert', notification);
        }
    });

    socket.on('disconnect', () => {
        const userData = userSockets.get(socket.id);
        if(userData){
            const { roomId, stationType } = userData;
            const room = rooms.get(roomId);

            if(room){
                if(stationType === 'person'){
                    room.person = null;
                }else if(stationType === 'dog'){
                    room.dog = null;
                }
                socket.to(roomId).emit('user-left', { stationType });
                if(!room.person && !room.dog){
                    rooms.delete(roomId);
                }
            }

            userSockets.delete(socket.id);
        }
        console.log('Client disconnected:', socket.id);
    });
});

//error handling middleware
app.use((err, req, res, next) => {
    console.log(err.stack);
    res.status(500).json({ error: 'Something went wrong!'});
});


server.listen(port, "0.0.0.0",() => {
    console.log('server running on port', port);
})