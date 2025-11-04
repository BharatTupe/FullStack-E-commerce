import Coupon from "../models/coupon.model.js";
import Order from "../models/order.model.js";


export const createCheckoutSession = async (req, res) => {
    try {
        const {products, couponCode} = req.body;

        if(!Array.isArray(products) || products.length === 0){
            return res.status(400).json({error:"Invalid or empty products array"});
        }

        let totalAmount = 0;
        for (const p of products) {
            totalAmount += p.price * (p.quantity || 1);
        }

        let coupon = null;
        if(couponCode){
            coupon = await Coupon.findOne({code: couponCode, userId: req.user._id, isActive: true});
            if(coupon){
                totalAmount -= Math.round((totalAmount * coupon.discountPercentage) / 100);
            }
        }
        // Simulate creation of a session Id and payment success
        const sessionId = "sess_" + Math.random().toString(36).substring(2, 10);
        // Simulate payment success/failure
        const paymentStatus = Math.random() < 0.8 ? "paid" : "failed"; // 80% chance success

        const newOrder = new Order({
            user: req.user._id,
            products: products.map((p) => ({
                product: p._id,
                quantity: p.quantity,
                price: p.price,
            })),
            totalAmount,
            sessionId,
            couponCode: couponCode || null,
            paymentStatus,
        });

        await newOrder.save();
        

        if(totalAmount >= 20000){
            await createNewCoupon(req.user._id);
        }
        
        
        res.status(200).json({
            paymentStatus,
            sessionId,
            totalAmount: totalAmount / 100,
        });
    } catch (error) {
        console.error("Error processing simulated checkout:", error);
        res.status(500).json({message:"Error processing simulated checkout",error: error.message});
    }
}

export const checkoutSuccess = async (req, res) => {
    try {
        const {sessionId} = req.body;

        const order = await Order.findOne({sessionId});
        const couponCode = order.couponCode;
        const paymentStatus = order.paymentStatus;

        if(paymentStatus == "paid"){
            if(couponCode){
                await Coupon.findOneAndUpdate(
                    {code: couponCode, userId: req.user._id},
                    {isActive: false}
                )
            }

            res.status(200).json({
                success: true,
                message: "payment simulated successfully, order created, and coupon deactivated if used.",
                orderId: order._id
            });
        }else{
            res.status(400).json({success: false, message:"Payment simulation failed"});
        }
    } catch (error) {
        console.error("Error processing successful checkout:",error);
        res.status(500).json({message:"Error processing successful checkout",error:error.message});
    }
}


async function createNewCoupon(userId) {
	await Coupon.findOneAndDelete({ userId });

	const newCoupon = new Coupon({
		code: "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase(),
		discountPercentage: 10,
		expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
		userId: userId,
	});

	await newCoupon.save();

	return newCoupon;
}