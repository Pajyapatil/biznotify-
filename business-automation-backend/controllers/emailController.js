import sendEmail from "../services/emailService.js";

export const sendMailController = async (req, res) => {
  const { to, subject, message } = req.body;

  try {
    if (!to || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Recipients, subject, and message are required",
      });
    }

    const response = await sendEmail(to, subject, message, `<h2>${message}</h2>`);

    return res.status(200).json({
      success: true,
      message: "Email sent successfully",
      statusCode: response?.[0]?.statusCode || 202,
      mode: response?.[0]?.mode || "mock",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.response?.body || error.message,
    });
  }
};
