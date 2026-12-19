
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const planId = process.env.RAZORPAY_PLAN_ID;

  if (!keyId || !keySecret || !planId) {
    return res.status(500).json({
      error: "Razorpay environment variables are missing"
    });
  }

  try {
    const response = await fetch(
      "https://api.razorpay.com/v1/subscriptions",
      {
        method: "POST",
        headers: {
          "Authorization":
            "Basic " +
            Buffer.from(keyId + ":" + keySecret).toString("base64"),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          plan_id: planId,
          total_count: 12,
          quantity: 1,
          customer_notify: 1
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.description || "Subscription creation failed"
      });
    }

    return res.status(200).json({
      subscription_id: data.id,
      key_id: keyId
    });

  } catch (error) {
    return res.status(500).json({
      error: "Server error while creating subscription"
    });
  }
}
