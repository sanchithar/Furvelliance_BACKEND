const User = require('../models/user-model');
const jwt = require('jsonwebtoken');

const userCltr = {};

const generateToken = (id) => {
    return jwt.sign({id}, process.env.JWT_SECRET, { expiresIn: '30d'});
};

userCltr.register = async(req, res) => {
    try{
        const { name, email, password, role } = req.body;
        const userExists = await User.findOne({ email });
        if(userExists){
            return res.status(400).json({error: 'User already exists'});
        }
        const user = await User.create({ name, email, password, role });
        res.status(201).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            token: generateToken(user._id)
        });
    }catch(err){
        res.status(500).json({ error: err.message });
    }
}

userCltr.login = async(req, res) => {
    try{
        const { email, password } = req.body;
        const user = await User.findOne({ email }).populate('subscription');
        if(!user || !(await user.comparePassword(password))){
            return res.status(401).json({ error: 'Invalid email or password'});
        }
        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            subscription: user.subscription,
            token: generateToken(user._id)
        });
    }catch(err){
        res.status(500).json({ error: err.message});
    }
}

userCltr.account = async(req, res) => {
    try{
        const user = await User.findById(req.user._id).populate('pets').populate('subscription');
        res.json(user);
    }catch(err){
        console.log(err);
        res.status(500).json({ error: err.message})
    }
}

userCltr.list = async(req, res) => {
    try{
        const user = await User.findById(req.params.id).select('-password').populate('pets').populate('subscription');
        if(!user){
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    }catch(err){
        res.status(500).json({ error: err.message })
    }
}

userCltr.editUser = async(req, res) => {
    try{
        const { name, email } = req.body;
        const user = await User.findByIdAndUpdate(req.params.id, { name, email }, { new: true, runValidators: true }).select('-password');
        if(!user){
            return res.status(404).json({ error: 'User not found'});
        }
        res.json(user);
    }catch(err){
        res.status(500).json({ error: err.message })
    }
}



module.exports = userCltr;