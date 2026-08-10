import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    period: { type: String, default: "month" },
    features: [{ type: String }],
    popular: { type: Boolean, default: false },
    color: { type: String, default: "#0ea5e9" },
  },
  { timestamps: true }
);

export default mongoose.models.Subscription || mongoose.model("Subscription", subscriptionSchema);
