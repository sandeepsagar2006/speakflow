import crypto from "crypto";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!keyId || !keySecret || !supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: "Server environment variables are missing"
    });
  }

  try {
    const authHeader = req.headers.authorization || "";
    const accessToken = authHeader.replace("Bearer ", "");

    if (!accessToken) {
      return res.status(401).json({ error: "Please login first" });
    }

    const userResponse = await fetch(
      `${supabaseUrl}/auth/v1/user`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    if (!userResponse.ok) {
      return res.status(401).json({ error: "Invalid login session" });
    }

    const user = await userResponse.json();

    const {
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature
    } = req.body || {};

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
      return res.status(400).json({ error: "Payment details missing" });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ error: "Payment verification failed" });
    }

    const subscriptionResponse = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${razorpay_subscription_id}`,
      {
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(keyId + ":" + keySecret).toString("base64")
        }
      }
    );

    const subscription = await subscriptionResponse.json();

    if (!subscriptionResponse.ok) {
      return res.status(400).json({ error: "Could not verify subscription" });
    }

    if (
      subscription.notes?.supabase_user_id !== user.id ||
      subscription.plan_id !== process.env.RAZORPAY_PLAN_ID
    ) {
      return res.status(403).json({ error: "Subscription does not match this account" });
    }

    return res.status(200).json({
      verified: true,
      subscription_status: subscription.status,
      message: "Payment signature verified"
    });

  } catch (error) {
    return res.status(500).json({
      error: "Server error during verification"
    });
  }
}
