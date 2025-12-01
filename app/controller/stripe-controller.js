const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const subscription = require('../models/subscription-model');
const User = require('../models/user-model');

const PLAN_PRICES = {
    basic: 99,
    premium: 499,
    enterprise: 999
};

const stripeCltr = {};

stripeCltr.createCheckoutSession = async(req, res) => {
    try{
        const { planType } = req.body;

        if(!PLAN_PRICES[planType]){
            return res.status(400).json({ error: 'Invalid plan type'});
        }
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [
                {
                    price_data: {
                        currency: 'inr',
                        product_data: {
                            name: `furvelliance - ${planType.charAt(0).toUpperCase() + planType.slice(1)} Plan`,
                            description: `Monthly subscription for the ${planType} plan`,
                        },
                        unit_amount: Math.round(PLAN_PRICES[planType] * 100), //amount in paise
                        recurring: {
                            interval: 'month',
                        },
                    },
                    quantity: 1,
                }
            ],
            mode: 'subscription',
            success_url: `${process.env.CLIENT_URL}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.CLIENT_URL}/pricing`,
            client_reference_id: req.user._id.toString(),
            metadata: {
                userId: req.user._id.toString(),
                planType: planType
            }
        });
        res.json({ sessionId: session.id, url: session.url });
    }catch(err){
        console.log('Stripe checkout error:', err);
        res.status(500).json({ error: err.message })
    }
}


stripeCltr.webhooks = async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;
    
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }
    
    try {
      switch (event.type) {
        case 'checkout.session.completed':
          const session = event.data.object;
          await handleCheckoutSessionCompleted(session);
          break;
          
        case 'customer.subscription.updated':
          const updatedSubscription = event.data.object;
          await handleSubscriptionUpdated(updatedSubscription);
          break;
          
        case 'customer.subscription.deleted':
          const deletedSubscription = event.data.object;
          await handleSubscriptionDeleted(deletedSubscription);
          break;
          
        case 'invoice.payment_failed':
          const invoice = event.data.object;
          await handlePaymentFailed(invoice);
          break;
          
        default:
          console.log(`Unhandled event type: ${event.type}`);
      }
      
      res.json({ received: true });
    } catch (error) {
      console.error('Webhook handler error:', error);
      res.status(500).json({ error: 'Webhook handler failed' });
    }
};

async function handleCheckoutSessionCompleted(session) {
    const userId = session.metadata.userId;
    const planType = session.metadata.planType;
    const stripeSubscriptionId = session.subscription;
    const stripeCustomerId = session.customer;
    
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);
    
    const subscription = await Subscription.create({
      user: userId,
      planType: planType,
      startDate: startDate,
      endDate: endDate,
      isActive: true,
      paymentId: session.payment_intent || session.id,
      stripeCustomerId: stripeCustomerId,
      stripeSubscriptionId: stripeSubscriptionId
    });
    
    await User.findByIdAndUpdate(userId, {
      subscription: subscription._id
    });
    
    console.log(`Subscription created for user ${userId}`);
}
  
async function handleSubscriptionUpdated(stripeSubscription) {
    const subscription = await Subscription.findOne({
      stripeSubscriptionId: stripeSubscription.id
    });
    
    if (subscription) {
      subscription.isActive = stripeSubscription.status === 'active';
      subscription.endDate = new Date(stripeSubscription.current_period_end * 1000);
      await subscription.save();
      console.log(`Subscription updated: ${stripeSubscription.id}`);
    }
}
  
async function handleSubscriptionDeleted(stripeSubscription) {
    const subscription = await Subscription.findOne({
      stripeSubscriptionId: stripeSubscription.id
    });
    
    if (subscription) {
      subscription.isActive = false;
      await subscription.save();
      console.log(`Subscription cancelled: ${stripeSubscription.id}`);
    }
}
  
async function handlePaymentFailed(invoice) {
    console.log(`Payment failed for subscription: ${invoice.subscription}`);
}

stripeCltr.subscriptionStatus = async (req, res) => {
    try {
      const user = await User.findById(req.user._id).populate('subscription');
      
      if (!user.subscription) {
        return res.json({ hasSubscription: false });
      }
      
      res.json({
        hasSubscription: true,
        subscription: user.subscription
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
}

stripeCltr.cancelSubscription = async (req, res) => {
    try {
      const user = await User.findById(req.user._id).populate('subscription');
      
      if (!user.subscription || !user.subscription.stripeSubscriptionId) {
        return res.status(404).json({ error: 'No active subscription found' });
      }
      
      await stripe.subscriptions.cancel(user.subscription.stripeSubscriptionId);
      
      user.subscription.isActive = false;
      await user.subscription.save();
      
      res.json({ message: 'Subscription cancelled successfully' });
    } catch (err) {
      console.error('Cancel subscription error:', err);
      res.status(500).json({ error: err.message });
    }
}

module.exports = stripeCltr;