const Notification = require('../models/notification-model');
const notificationCltr = {};

notificationCltr.create = async(req, res) => {
    try{
        const { petId, message, alertType } = req.body;
        const notification = await Notification.create({
            user: req.user._id,
            pet: petId,
            message,
            alertType
        });
        res.status(201).json(notification);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

notificationCltr.list = async(req, res) => {
    try{
        const notifications = await Notification.find({ user: req.user._id }).populate('pet', 'name species').sort('-timestamp').limit(50);
        res.json(notifications);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

notificationCltr.editReadStatus = async(req, res) => {
    try{
        const notification = await Notification.findByIdAndUpdate(req.params.id, { read: true }, { new: true }); //sets read property of notification to true
        if(!notification){
            return res.status(404).json({ error: 'Notification not found'});
        }
        res.json(notification);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

notificationCltr.markAllRead = async(req, res) => {
    try{
        await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
        res.json({ message: 'All notifications marked as read'});
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

module.exports = notificationCltr;