const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  pet: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pet'
  },
  message: {
    type: String,
    required: true
  },
  alertType: {
    type: String,
    required: true,
    enum: ['barking', 'motion', 'unusual_activity', 'info', 'warning']
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  read: {
    type: Boolean,
    default: false
  }
});

notificationSchema.index({ user: 1, timestamp: -1 });

const Notification = mongoose.model('Notification', notificationSchema)
module.exports = Notification;