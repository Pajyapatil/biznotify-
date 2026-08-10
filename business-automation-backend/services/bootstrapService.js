import bcrypt from "bcryptjs";
import Subscription from "../models/Subscription.js";
import User from "../models/User.js";
import { DEFAULT_SUBSCRIPTION_PLANS, DEMO_USERS } from "../utils/defaultData.js";

export const seedDefaultData = async () => {
  const subscriptionCount = await Subscription.countDocuments();
  if (!subscriptionCount) {
    await Subscription.insertMany(DEFAULT_SUBSCRIPTION_PLANS);
  }

  const userCount = await User.countDocuments();
  if (!userCount) {
    const users = await Promise.all(
      DEMO_USERS.map(async (user) => ({
        ...user,
        password: await bcrypt.hash(user.password, 10),
      }))
    );

    await User.insertMany(users);
  }
};
