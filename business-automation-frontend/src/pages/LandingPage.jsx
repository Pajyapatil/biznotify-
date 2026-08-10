import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faBookOpen,
  faCheckCircle,
  faComments,
  faMessage,
  faEnvelope,
  faGlobe,
  faShieldHalved,
  faBolt,
  faChartLine,
  faHeadset,
  faMoon,
  faPaperPlane,
  faSun,
  faXmark,
  faRobot,
} from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import "./LandingPage.css";
import { useAppContext } from "../context/AppContext";
import businessMessagingImage from "../assets/business-messaging-around-world.png";
import { generateAIResponse } from "../services/groqService";

const FAQ_KNOWLEDGE_BASE = [
  {
    question: "How do I register and log in?",
    keywords: ["register", "signup", "sign up", "login", "log in", "account"],
    answer:
      "Create an account from the Register page, then use the Login page to sign in. After registration, BizNotify sends you to login so you can use the same email and password.",
  },
  {
    question: "How do I add contacts?",
    keywords: ["contact", "contacts", "import", "csv", "audience"],
    answer:
      "Open Contacts in the dashboard to add a single contact, import a CSV, or create reusable contact groups for campaigns and schedules.",
  },
  {
    question: "How do campaigns work?",
    keywords: ["campaign", "send", "broadcast", "message", "preview"],
    answer:
      "Campaigns let you compose a message, choose the audience, preview it on mobile, and either save it as a draft or send it immediately.",
  },
  {
    question: "How do schedules work?",
    keywords: ["schedule", "scheduling", "date", "time", "later"],
    answer:
      "Schedules let you choose a future date and time, pick the audience, and let BizNotify create and process the campaign automatically when it becomes due.",
  },
  {
    question: "Where can I see replies and fallbacks?",
    keywords: ["reply", "replies", "fallback", "response", "responses", "notification"],
    answer:
      "Use the Responses page to review fallback delivery activity and customer replies. Admins can also use Notifications to manage landing-page inquiries.",
  },
  {
    question: "What channels are supported?",
    keywords: ["channel", "whatsapp", "sms", "email"],
    answer:
      "BizNotify supports WhatsApp, SMS, Email, and multi-channel campaign setups, with mobile previews available before sending.",
  },
];

const USER_MANUAL_STEPS = [
  {
    title: "Create your account",
    text: "Register with your name, organization, email, and password. After registration, log in from the login page.",
  },
  {
    title: "Build your audience",
    text: "Add contacts one by one or import them in bulk. Create reusable groups so repeated campaigns take less time.",
  },
  {
    title: "Create a campaign",
    text: "Write the message, attach media when needed, choose the delivery channel, and use the phone preview before sending.",
  },
  {
    title: "Schedule future sends",
    text: "Choose a date and AM/PM time to automate later delivery. The scheduler will create the campaign when the time arrives.",
  },
  {
    title: "Track replies and activity",
    text: "Use Responses and Notifications to review customer inquiries, reply from the app, and monitor fallback delivery logs.",
  },
];

function LandingPage() {
  const { currentUser, isAuthenticated, themeMode, toggleTheme, subscriptionPlans } = useAppContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [faqInput, setFaqInput] = useState("");
  const [isAILoading, setIsAILoading] = useState(false);
  const [faqConversation, setFaqConversation] = useState([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hi! 👋 I'm the BizNotify assistant. How can I help you today?",
    },
  ]);
  const [stats, setStats] = useState({
    messages: 0,
    customers: 0,
  });
  const chatMessagesEndRef = useRef(null);

  const dashboardLink = currentUser?.role === "admin" ? "/admin" : "/dashboard";
  const primaryActionLink = isAuthenticated ? dashboardLink : "/register";
  const secondaryActionLink = isAuthenticated ? dashboardLink : "/login";

  const answerFaqQuestion = (question) => {
    const normalizedQuestion = question.trim().toLowerCase();
    if (!normalizedQuestion) {
      return "Please enter a question so I can help.";
    }

    const match = FAQ_KNOWLEDGE_BASE.find((entry) =>
      entry.keywords.some((keyword) => normalizedQuestion.includes(keyword))
    );

    return match
      ? match.answer
      : "I can help with registration, contacts, campaigns, schedules, responses, and supported channels. Try asking about one of those topics.";
  };

  const handleFaqSubmit = async (question) => {
  const askedQuestion = question.trim();
  if (!askedQuestion) return;

  // Add user message immediately
  const userMessageId = `user-${Date.now()}`;
  setFaqConversation((current) => [
    ...current,
    { id: userMessageId, sender: "user", text: askedQuestion },
  ]);
  setFaqInput("");
  setAssistantOpen(true);
  setIsAILoading(true);

  try {
    // Get AI response with knowledge base context
    const aiResponse = await generateAIResponse(askedQuestion, faqConversation);
    
    if (aiResponse) {
      // Use AI response
      setFaqConversation((current) => [
        ...current,
        { 
          id: `assistant-${Date.now() + 1}`, 
          sender: "assistant", 
          text: aiResponse,
          source: 'ai'
        },
      ]);
    } else {
      // Fallback response
      const fallbackText = "I apologize, but I'm having trouble processing your request right now. Please try again or check our User Manual for help.";
      setFaqConversation((current) => [
        ...current,
        { 
          id: `assistant-${Date.now() + 1}`, 
          sender: "assistant", 
          text: fallbackText,
          source: 'fallback'
        },
      ]);
    }
  } catch (error) {
    console.error("Error:", error);
    const errorText = "I encountered an error. Please try asking your question differently or contact our support team.";
    setFaqConversation((current) => [
      ...current,
      { 
        id: `assistant-${Date.now() + 1}`, 
        sender: "assistant", 
        text: errorText,
        source: 'fallback'
      },
    ]);
  } finally {
    setIsAILoading(false);
  }
};

  const pricingPlans =
    subscriptionPlans && subscriptionPlans.length > 0
      ? subscriptionPlans
      : [
          {
            id: "starter",
            name: "Starter",
            price: "$49",
            description: "Perfect for small businesses",
            features: [
              "5,000 messages/month",
              "Email & SMS channels",
              "Basic analytics",
              "Email support",
              "1 team member",
            ],
            highlighted: false,
          },
          {
            id: "professional",
            name: "Professional",
            price: "$149",
            description: "For growing companies",
            features: [
              "25,000 messages/month",
              "All messaging channels",
              "Advanced analytics",
              "Priority support",
              "5 team members",
              "API access",
              "Custom templates",
            ],
            highlighted: true,
          },
          {
            id: "enterprise",
            name: "Enterprise",
            price: "Custom",
            description: "For large organizations",
            features: [
              "Unlimited messages",
              "All channels + custom",
              "Enterprise analytics",
              "Dedicated account manager",
              "Unlimited team members",
              "Advanced API",
              "SLA guarantee",
              "Custom integration",
            ],
            highlighted: false,
          },
        ];

  useEffect(() => {
    const targets = { messages: 5000000, customers: 15000 };
    const duration = 2000;
    const steps = 60;
    const interval = duration / steps;

    let currentStep = 0;
    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;

      setStats({
        messages: Math.floor(targets.messages * progress),
        customers: Math.floor(targets.customers * progress),
      });

      if (currentStep >= steps) {
        setStats(targets);
        clearInterval(timer);
      }
    }, interval);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!assistantOpen) {
      return;
    }

    chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [assistantOpen, faqConversation]);

  const features = [
    {
      icon: faMessage,
      title: "Multi-Channel Messaging",
      description: "SMS, WhatsApp and Email, all from one unified platform.",
    },
    {
      icon: faBolt,
      title: "Lightning Fast Delivery",
      description: "Messages delivered in seconds with 99.9% guaranteed uptime.",
    },
    {
      icon: faShieldHalved,
      title: "Security",
      description: "End-to-end encryption.",
    },
    {
      icon: faChartLine,
      title: "Real-Time Analytics",
      description: "Track delivery, opens, clicks in real-time.",
    },
    {
      icon: faGlobe,
      title: "Global Infrastructure",
      description: "Data centers worldwide ensuring low latency everywhere.",
    },
    {
      icon: faHeadset,
      title: "24/7 Priority Support",
      description: "Dedicated support team ready to help you anytime.",
    },
  ];

  return (
    <div className={`landing-page-v2 ${themeMode === "dark" ? "dark-mode" : ""}`}>
      <nav className="navbar">
        <div className="nav-container">
          <Link to="/" className="logo">
            <span className="logo-icon">B</span>
            <span className="logo-text">BizNotify</span>
          </Link>

          <div className={`nav-menu ${mobileMenuOpen ? "active" : ""}`}>
            <a href="#features" className="nav-link">
              Features
            </a>
            <a href="#pricing" className="nav-link">
              Pricing
            </a>
            <Link to="/contact" className="nav-link">
              Contact
            </Link>
          </div>

          <div className="nav-actions">
            <button className="theme-toggle-btn" onClick={toggleTheme}>
              <FontAwesomeIcon icon={themeMode === "dark" ? faSun : faMoon} />
            </button>

            <Link to={secondaryActionLink} className="nav-login">
              {isAuthenticated ? "Workspace" : "Sign In"}
            </Link>

            <Link to={primaryActionLink} className="nav-signup">
              {isAuthenticated ? "Open Dashboard" : "Get Started"}
            </Link>

            <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen((current) => !current)}>
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>
      </nav>

      <section className="hero-v2">
        <div className="hero-container">
          <div className="hero-content">
            <h1 className="hero-title">
              Reach Your Customers
              <span className="gradient-text"> Instantly</span>
              <br />
              At Scale
            </h1>

            <p className="hero-description">
              Send SMS, WhatsApp, and Email messages to millions with enterprise-grade reliability
              and developer-friendly APIs.
            </p>

            <div className="hero-cta">
              <Link to={primaryActionLink} className="cta-primary">
                {isAuthenticated ? "Open Dashboard" : "Get Started"} 
              </Link>
              <Link to={secondaryActionLink} className="cta-secondary">
                {isAuthenticated ? "Workspace" : "Sign In"}
              </Link>
              <button type="button" className="cta-manual" onClick={() => setAssistantOpen(true)}>
                Need Help? <FontAwesomeIcon icon={faComments} />
              </button>
            </div>
          </div>

          <div className="hero-visual-v2">
            <div className="preview-image-wrapper">
              <img
                src={businessMessagingImage}
                alt="Business messaging around world"
                className="preview-image"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="features-v2">
        <div className="container">
          <div className="section-header-v2">
            <span className="section-tag">Powerful Features</span>
            <h2>Everything you need to scale your messaging</h2>
            <p>Our platform provides all the tools you need to create, send, and track messages at scale.</p>
          </div>

          <div className="features-grid-v2">
            {features.map((feature, index) => (
              <div key={index} className="feature-card-v2">
                <div className="feature-icon-v2">
                  <FontAwesomeIcon icon={feature.icon} />
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="pricing-v2">
        <div className="container">
          <div className="section-header-v2">
            <span className="section-tag">Pricing</span>
            <h2>Choose the plan that fits your needs</h2>
            <p>Start with confidence. No hidden fees.</p>
          </div>

          <div className="pricing-grid-v2">
            {pricingPlans.map((plan, index) => (
              <div
                key={plan.id || index}
                className={`pricing-card-v2 ${plan.highlighted || plan.popular ? "highlighted" : ""}`}
              >
                {(plan.highlighted || plan.popular) && <div className="popular-badge">Most Popular</div>}
                <h3>{plan.name}</h3>
                <div className="price-v2">
                  <span className="amount">{typeof plan.price === "number" ? `Rs. ${plan.price}` : plan.price}</span>
                  {plan.price !== "Custom" && <span className="period">/{plan.period || "month"}</span>}
                </div>
                <p className="plan-description">{plan.description || "Maximize your productivity."}</p>
                <ul className="features-list-v2">
                  {(plan.features || []).map((feature, featureIndex) => (
                    <li key={featureIndex}>
                      <FontAwesomeIcon icon={faCheckCircle} />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link to={primaryActionLink} className={`pricing-cta ${plan.highlighted ? "primary" : "secondary"}`}>
                  {isAuthenticated ? "Open Dashboard" : "Get Started"}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="cta-v2">
        <div className="container">
          <div className="cta-content-v2">
            <h2>Ready to transform your messaging?</h2>
            <p>Join thousands of businesses using BizNotify to connect with customers.</p>
            <div className="cta-buttons-v2">
              <Link to={primaryActionLink} className="cta-primary-v2">
                {isAuthenticated ? "Open Dashboard" : "Create Account"} <FontAwesomeIcon icon={faArrowRight} />
              </Link>
              <Link to={secondaryActionLink} className="cta-secondary-v2">
                {isAuthenticated ? "Workspace" : "Sign In"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer-v2">
        <div className="container">
          <div className="footer-grid-v2">
            <div className="footer-col">
              <Link to="/" className="footer-logo-v2">
                <span className="logo-icon">B</span>
                <span className="logo-text">BizNotify</span>
              </Link>
              <p className="footer-description-v2">
                Professional messaging platform for businesses of all sizes.
              </p>
              <div className="social-links-v2">
                <a href="#">
                  <FontAwesomeIcon icon={faMessage} />
                </a>
                <a href="#">
                  <FontAwesomeIcon icon={faWhatsapp} />
                </a>
                <a href="#">
                  <FontAwesomeIcon icon={faEnvelope} />
                </a>
              </div>
            </div>

            <div className="footer-col">
              <h4>Product</h4>
              <ul>
                <li>
                  <a href="#features">Features</a>
                </li>
                <li>
                  <a href="#pricing">Pricing</a>
                </li>
                <li>
                  <a href="#">API Documentation</a>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Company</h4>
              <ul>
                <li>
                  <a href="#">About</a>
                </li>
                <li>
                  <a href="#">Blog</a>
                </li>
                <li>
                  <Link to="/contact">Contact Us</Link>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Resources</h4>
              <ul>
                <li>
                  <button type="button" className="footer-link-button" onClick={() => setAssistantOpen(true)}>
                    Help Center
                  </button>
                </li>
                <li>
                  <a href="#">Community</a>
                </li>
                <li>
                  <Link to="/contact">Contact Support</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom-v2">
            <p>&copy; 2026 BizNotify. All rights reserved.</p>
            <div className="footer-links-v2">
              <a href="#">Privacy Policy</a>
              <a href="#">Terms of Service</a>
              <a href="#">Cookie Policy</a>
            </div>
          </div>
        </div>
      </footer>

      <div className="landing-assistant-shell">
        {assistantOpen && (
          <div className="landing-assistant-panel" id="biznotify-assistant-panel" role="dialog" aria-label="BizNotify FAQ assistant">
            <div className="landing-assistant-header">
              <div className="landing-assistant-brand">
                <div className="landing-assistant-brand-mark">B</div>
                <div>
                  <span className="landing-assistant-kicker">BizNotify Assistant</span>
                  <h3>Get help with BizNotify</h3>
                  <p>Fast answers for login, campaigns, schedules, and replies.</p>
                </div>
              </div>
              <button
                type="button"
                className="landing-assistant-close"
                onClick={() => setAssistantOpen(false)}
                aria-label="Close assistant"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <div className="landing-assistant-body">
              <div className="faq-chatbot-messages">
                {faqConversation.map((entry) => (
                  <div
                    key={entry.id}
                    className={`faq-chatbot-bubble ${entry.sender === "user" ? "user" : "assistant"}`}
                  >
                    {entry.text}
                  </div>
                ))}
                
                {/* Loading indicator */}
                {isAILoading && (
                  <div className="faq-chatbot-bubble assistant">
                    <span className="thinking-dots">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                  </div>
                )}
                
                <div ref={chatMessagesEndRef} />
              </div>
            </div>

            <div className="landing-assistant-footer">
              <button type="button" className="landing-assistant-manual" onClick={() => setManualOpen(true)}>
                <FontAwesomeIcon icon={faBookOpen} /> User manual
              </button>

              <form
                className="faq-chatbot-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleFaqSubmit(faqInput);
                }}
              >
                <input
                  type="text"
                  value={faqInput}
                  onChange={(event) => setFaqInput(event.target.value)}
                  placeholder="How can I help?"
                  disabled={isAILoading}
                />
                <button type="submit" aria-label="Send question" disabled={isAILoading || !faqInput.trim()}>
                  <FontAwesomeIcon icon={faPaperPlane} />
                </button>
              </form>
            </div>
          </div>
        )}

        <button
          type="button"
          className={`landing-assistant-launcher ${assistantOpen ? "open" : ""}`}
          onClick={() => setAssistantOpen((current) => !current)}
          aria-expanded={assistantOpen}
          aria-controls="biznotify-assistant-panel"
        >
          <span className="landing-assistant-launcher-mark"><FontAwesomeIcon icon={faRobot} /></span>
        </button>
      </div>

      {manualOpen && (
        <div className="manual-modal-overlay" onClick={() => setManualOpen(false)}>
          <div className="manual-modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="manual-modal-header">
              <div>
                <span className="section-tag">User Manual</span>
                <h3>Getting started with BizNotify</h3>
              </div>
              <button type="button" className="manual-close-btn" onClick={() => setManualOpen(false)}>
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <div className="manual-step-list">
              {USER_MANUAL_STEPS.map((step, index) => (
                <article key={step.title} className="manual-step-card">
                  <span className="manual-step-number">{index + 1}</span>
                  <div>
                    <h4>{step.title}</h4>
                    <p>{step.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LandingPage;