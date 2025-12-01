const Pet = require('../models/pet-model');
const User = require('../models/user-model');
const petCltr = {};

petCltr.create = async(req, res) => {
    try{
        const { name, species, breed, age } = req.body;
        const pet = await Pet.create({
            name, 
            species,
            breed,
            age,
            owner: req.user._id
        });
        await User.findByIdAndUpdate(req.user._id, {
            $push: { pets: pet._id }
        });
        res.status(201).json(pet);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message });
    }
}

petCltr.list = async(req, res) => {
    try{
        const pets = await Pet.find({ owner: req.user._id }).populate('activities').sort('-createdAt');
        res.json(pets);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

petCltr.search = async(req, res) => {
    try{
        const pet = await Pet.findById(req.params.id).populate('activities').populate('owner', 'name email');
        if(!pet){
            return res.status(404).json({ error: 'Pet not found'});
        }
        res.json(pet);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

petCltr.editPet = async(req, res) => {
    try{
        const { name, species, breed, age } = req.body;
        const pet = await Pet.findByIdAndUpdate(req.params.id, { name, species, breed, age }, { new: true, runValidators: true });
        if(!pet){
            return res.status(404).json({ error: 'Pet not found'});
        }
        res.json(pet);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

petCltr.deletePet = async(req, res) => {
    try{
        const pet = await Pet.findByIdAndDelete(req.params.id);
        if(!pet){
            return res.status(404).json({ error: 'Pet not found'});
        }
        await User.findByIdAndUpdate(req.user._id, {
            $pull: { pets: pet._id }
        });
        res.json({ message: 'Pet deleted successfully'});
    }catch(err){

    }
}

module.exports = petCltr;
