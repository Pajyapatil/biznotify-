# BizNotify 🚀

BizNotify is a full-stack business automation and notification platform designed to streamline customer communications, automated campaign scheduling, email/message delivery, subscription management, and inquiry responses.

---

## 🏗️ Project Architecture

The repository is structured as a full-stack monorepo:

```text
BizNotify/
├── business-automation-backend/    # Node.js, Express, MongoDB REST API
└── business-automation-frontend/   # React, Vite, Tailwind/CSS Web App
```

---

## ✨ Features

- **Auth & User Management**: User authentication with JWT & bcrypt.
- **Campaign Management**: Automated email & WhatsApp campaign scheduling.
- **Contact & Group Organization**: Manage customer contact lists and segment groups.
- **Email Service**: Integration with SendGrid & custom email transport mechanisms.
- **Inbound Reply & Inquiry Tracking**: Handle inbound customer replies and webhook notifications.
- **Subscription & Payment Gateway**: Razorpay integration for subscription plan management.
- **AI Integrations**: Groq AI API integration for smart messaging and content generation.

---

## 🛠️ Tech Stack

### Backend
- **Node.js** & **Express.js**
- **MongoDB** & **Mongoose**
- **SendGrid Mail API**
- **Razorpay SDK**
- **Cron / Node-Scheduler**

### Frontend
- **React.js**
- **Vite**
- **CSS / Modern UI Components**
- **Groq SDK**

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+ recommended)
- [MongoDB](https://www.mongodb.com/) (Local instance or MongoDB Atlas cluster)

---

### 1. Setting Up the Backend

1. Navigate to the backend directory:
   ```bash
   cd business-automation-backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in your MongoDB URI, SendGrid API key, Razorpay keys, and server port.

4. Start the server:
   ```bash
   npm start
   # or for development mode:
   npm run dev
   ```

---

### 2. Setting Up the Frontend

1. Navigate to the frontend directory:
   ```bash
   cd business-automation-frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Provide your `VITE_GROQ_API_KEY`.

4. Start the development server:
   ```bash
   npm run dev
   ```

---

## 📄 Environment Variables

Refer to `.env.example` in both `business-automation-backend` and `business-automation-frontend` for required configuration keys. **Never commit `.env` files containing production secrets to version control.**

---

## 📝 License

This project is proprietary and all rights are reserved.
