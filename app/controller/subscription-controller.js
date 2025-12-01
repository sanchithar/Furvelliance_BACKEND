const Subscription = require('../models/subscription-model');
const subscriptionCltr = {};

//to get current user's subscription
subscriptionCltr.mySubscription = async(req, res) => {
    try{
        const subscription = await Subscription.findOne({ user: req.user._id }).sort('-startDate');
        if(!subscription){
            return res.status(404).json({ error: 'No subscription found for this user'});
        }
        res.json(subscription);
    }catch(err){
        res.status(500).json({ error: err.message});
    }
}

//to get any subscription info by id
subscriptionCltr.getById = async(req, res) => {
    try{
        const subscription = await Subscription.findById(req.params.id).populate('user', 'name email');
        if(!subscription){
            return res.status(404).json({ error: 'Subscription not found'});
        }
        res.json(subscription);
    }catch(err){
        res.status(500).json({ error: err.message} );
    }
}

module.exports = subscriptionCltr;