const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  planType: {
    type: String,
    required: true,
    enum: ['basic', 'premium', 'enterprise']
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  paymentId: {
    type: String,
    required: true
  },
  stripeCustomerId: String,
  stripeSubscriptionId: String
});

const Subscription = mongoose.model('Subscription', subscriptionSchema)
module.exports = Subscription;