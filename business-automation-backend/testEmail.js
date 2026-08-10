import sendEmail from "./services/emailService.js";

const test = async () => {
  try {
    await sendEmail(
      "your_email@gmail.com",
      "Test 🚀",
      "Hello",
      "<h1>Hello from SendGrid</h1>"
    );
  } catch (err) {
    console.error("Test failed:", err.message);
  }
};

test();