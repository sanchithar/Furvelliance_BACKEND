const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  pet: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pet',
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['barking', 'motion', 'eating', 'sleeping', 'unusual_behavior', 'pose_detected']
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  description: {
    type: String,
    trim: true
  }
});

activitySchema.index({ pet: 1, timestamp: -1 });

const Activity = mongoose.model('Activity', activitySchema)
module.exports = Activity;