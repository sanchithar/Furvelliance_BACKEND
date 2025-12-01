const Activity = require('../models/activity-model');
const Pet = require('../models/pet-model');
const activityCltr = {};

activityCltr.create = async(req, res) => {
    try{
        const { petId, type, confidence, description } = req.body;
        const activity = await Activity.create({
            pet: petId,
            type,
            confidence,
            description
        });
        await Pet.findByIdAndUpdate(petId, {
            $push: { activities: activity._id }
        });
        res.status(201).json(activity);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

activityCltr.searchWithinPet = async(req, res) => {
    try{
        const activities = await Activity.find({ pet: req.params.petId }).sort('-timestamp').limit(100);
        res.json(activities);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

activityCltr.search = async(req, res) => {
    try{
        const activity = await Activity.findById(req.params.id).populate('pet');
        if(!activity){
            return res.status(404).json({ error: 'Activity not found'});
        }
        res.json(activity);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

module.exports = activityCltr;