const jwt = require('jsonwebtoken');
const User = require('../models/user-model');

exports.protect = async(req,res,next) => {
    try{
        let token;
        if(req.headers.authorization && req.headers.authorization.startsWith('Bearer')){
            // Removing bearer  ['Bearer', 'eyJhbGci...'][1] → 'eyJhbGci...'
            token = req.headers.authorization.split(' ')[1];
        }
        if(!token){
            return res.status(401).json({ error: 'Not authorized to access this route'});
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if(!req.user){
            return res.status(401).json({ error: 'User not found'});
        }
        if(!req.user.isActive){
            return res.status(401).json({ error: 'User account is deactivated'});
        }
        next();
    }catch(err){
        return res.status(401).json({ error: 'Not authorized to access this route'});
    }
};

exports.authorize = (...roles) => {
    return (req,res,next) => {
        if(!roles.includes(req.user.role)){
            return res.status(403).json({ error: `User role ${req.user.role} is not authorized to access this route`});
        }
        next();
    };
};

exports.isAdmin = (req,res,next) => {
    if(req.user.role !== 'admin'){
        return res.status(403).json({ error: 'Access denied. Only Admin can access'});
    }
    next();
};