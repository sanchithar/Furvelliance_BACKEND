const User = require('../models/user-model');
const Pet = require('../models/pet-model');
const Activity = require('../models/activity-model');
const Subscription = require('../models/subscription-model');
const Notification = require('../models/notification-model');

const adminCltr = {};

adminCltr.listAllUsers = async(req, res) => {
    try{
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const users = await User.find().select('-password').populate('pets').populate('subscription').sort('-createdAt').skip(skip).limit(limit);
        const total = await User.countDocuments();
        res.json({
            users,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalUsers: total
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.userById = async(req, res) => {
    try{
        const user = await User.findById(req.params.id).select('-password').populate('pets').populate('subscription');
        if(!user){
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.updateUser = async(req, res) => {
    try{
        const { name, email, role, isActive } = req.body;
        const user = await User.findByIdAndUpdate(req.params.id, { name, email, role, isActive }, { new: true, runValidators: true }).select('-password');
        if(!user){
            return res.status(404).json({ error: 'User not found'});
        }
        res.json(user);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.deleteUser = async(req, res) => {
    try{
        const user = await User.findByIdAndDelete(req.params.id);
        if(!user){
            return res.status(404).json({ error: 'User not found'});
        }
        await Pet.deleteMany({ owner: user._id });

        const pets = await Pet.find({ owner: user._id });
        const petIds = pets.map(pet => pet._id);
        await Activity.deleteMany({ pet: { $in: petIds } });

        await Subscription.deleteMany({ user: user._id });
        await Notification.deleteMany({ user: user._id });
        await user.deleteOne();

        res.json({ message: 'User and associated data deleted successfully' });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.toggleActivation = async(req, res) => {
    try{
        const user = await User.findById(req.params.id);
        if(!user){
            return res.status(404).json({ error: 'User not found'});
        }
        user.isActive = !user.isActive;
        await user.save();
        res.json({ 
            message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully,`,
            user: { _id: user._id, isActive: user.isActive }
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.dashboardStats = async(req, res) => {
    try{
        const totalUsers = await User.countDocuments();
        const activeUsers = await User.countDocuments({ isActive: true });
        const totalPets = await Pet.countDocuments();
        const totalActivities = await Activity.countDocuments();
        const activeSubscriptions = await Subscription.countDocuments({ isActive: true });

        //revenue calculations
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const recentSubscriptions = await Subscription.find({ startDate: { $gte: thirtyDaysAgo }, isActive: true });

        const PLAN_PRICES = {
            basic: 99,
            premium: 499,
            enterprise: 999
        };
        const monthlyRevenue = recentSubscriptions.reduce((sum, sub) => {
            return sum + (PLAN_PRICES[sub.planType] || 0);
        }, 0);
        //last 7 days user growth
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const newUsersThisWeek = await User.countDocuments({ createdAt: { $gte: sevenDaysAgo } });

        res.json({
            totalUsers,
            activeUsers,
            totalPets,
            totalActivities,
            activeSubscriptions,
            monthlyRevenue: monthlyRevenue.toFixed(2),
            newUsersThisWeek
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.listAllPets = async(req, res) => {
    try{
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const pets = await Pet.find().populate('owner', 'name email').populate('activities').sort('-createdAt').skip(skip).limit(limit);
        const total = await Pet.countDocuments();
        res.json({
            pets,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalPets: total
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.deletePet = async(req, res) => {
    try{
        const pet = await Pet.findByIdAndDelete(req.params.id);
        if(!pet){
            return res.status(404).json({ error: 'Pet not found'});
        }
        await Activity.deleteMany({ pet: pet._id });
        await User.findByIdAndUpdate(pet.owner, {
            $pull: { pets: pet._id }
        });
        res.json({ message: 'Pet deleted successfully' });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.listAllActivities = async(req, res) => {
    try{
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const skip = (page - 1) * limit;

        const activities = await Activity.find()
            .populate({ 
                path: 'pet', 
                populate: { path: 'owner', select: 'name email'}})
            .sort('-timestamp')
            .skip(skip).
            limit(limit);
        const total = await Activity.countDocuments();
        res.json({
            activities,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalActivities: total
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.activityStats = async(req, res) => {
    try{
        const stats = await Activity.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    avgConfidence: { $avg: '$confidence' }
                }
            },
            {
                $sort: { count: -1 }
            }
        ]);
        res.json(stats);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.listAllSubscriptions = async(req, res) => {
    try{
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const subscriptions = await Subscription.find()
            .populate('user', 'name email')
            .sort('-startDate')
            .skip(skip)
            .limit(limit);
        const total = await Subscription.countDocuments();
        res.json({
            subscriptions,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalSubscriptions: total
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.subscriptionStats = async(req, res) => {
    try{
        const stats = await Subscription.aggregate([
            {
                $match: { isActive: true }
            },
            {
                $group: {
                    _id: '$planType',
                    count: { $sum: 1 }
                }
            }
        ]);
        res.json(stats);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.cancelSubscription = async(req, res) => {
    try{
        const subscription = await Subscription.findById(req.params.id);
        if(!subscription){
            return res.status(404).json({ error: 'Subscription not found'});
        }
        subscription.isActive = false;
        subscription.endDate = new Date();
        await subscription.save();
        res.json({ message: 'Subscription cancelled successfully', subscription });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.listAllNotifications = async(req, res) => {
    try{
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const skip = (page - 1) * limit;

        const notifications = await Notification.find()
            .populate('user', 'name email')
            .populate('pet', 'name species')
            .sort('-timestamp')
            .skip(skip)
            .limit(limit);
        const total = await Notification.countDocuments();
    
        res.json({
            notifications,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalNotifications: total
        });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

adminCltr.broadcastNotification = async(req, res) => {
    try{
        const { message, alertType } = req.body;
        const users = await User.find({ isActive: true });
        const notifications = users.map(user => ({
            user: user._id,
            message,
            alertType: alertType || 'info',
            timestamp: new Date(),
            read: false
        }));
        await Notification.insertMany(notifications);
        res.json({ message: `Broadcast sent to ${users.length} users`, count: users.length });
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

//system logs
adminCltr.systemActivityLogs = async(req, res) => {
    try{
        const limit = parseInt(req.query.limit) || 100;
        const logs = await Activity.find()
            .populate({
                path: 'pet',
                populate: { path: 'owner', select: 'name email' }
            })
            .sort('-timestamp')
            .limit(limit);
        res.json(logs);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

module.exports = adminCltr;