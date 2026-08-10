import { useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faMapMarkerAlt,
    faPhone,
    faEnvelope,
    faClock,
    faPaperPlane,
    faCheckCircle,
    faBuilding,
    faHeadset,
    faGlobe,
} from "@fortawesome/free-solid-svg-icons";
import { faTwitter, faLinkedin, faFacebook, faInstagram } from "@fortawesome/free-brands-svg-icons";
import "./ContactUs.css";
import { useAppContext } from "../context/AppContext";

function ContactUs() {
    const { themeMode, submitContactInquiry } = useAppContext();
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        company: "",
        subject: "",
        message: "",
        preferredContact: "email",
        inquiryType: "general"
    });

    const [submitted, setSubmitted] = useState(false);
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        // Clear error for this field when user starts typing
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: "" }));
        }
    };

    const validateForm = () => {
        const newErrors = {};

        if (!formData.firstName.trim()) {
            newErrors.firstName = "First name is required";
        }

        if (!formData.lastName.trim()) {
            newErrors.lastName = "Last name is required";
        }

        if (!formData.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = "Please enter a valid email address";
        }

        if (!formData.message.trim()) {
            newErrors.message = "Message is required";
        } else if (formData.message.trim().length < 10) {
            newErrors.message = "Message must be at least 10 characters";
        }

        if (formData.phone && !/^[\d\s\-+()]{10,}$/.test(formData.phone)) {
            newErrors.phone = "Please enter a valid phone number";
        }

        return newErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validationErrors = validateForm();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsSubmitting(true);

        const result = await submitContactInquiry(formData);
        setIsSubmitting(false);

        if (!result.success) {
            setErrors({ submit: result.error || "Unable to send your message right now." });
            return;
        }

        setSubmitted(true);
        setFormData({
            firstName: "",
            lastName: "",
            email: "",
            phone: "",
            company: "",
            subject: "",
            message: "",
            preferredContact: "email",
            inquiryType: "general"
        });
    };

    const contactInfo = [
        {
            icon: faMapMarkerAlt,
            title: "Visit Us",
            lines: ["123 Business Avenue", "Tech District, CA 94105", "United States"]
        },
        {
            icon: faPhone,
            title: "Call Us",
            lines: ["+1 (555) 123-4567", "+1 (555) 987-6543"]
        },
        {
            icon: faEnvelope,
            title: "Email Us",
            lines: ["support@biznotify.com"]
        },
        {
            icon: faClock,
            title: "Business Hours",
            lines: ["Mon - Fri: 9:00 AM - 6:00 PM", "Sat: 10:00 AM - 4:00 PM", "Sun: Closed"]
        }
    ];

    const inquiryTypes = [
        { value: "general", label: "General" },
        { value: "sales", label: "Pricing" },
        { value: "support", label: "Technical Support" },
        { value: "partnership", label: "Partnership Opportunities" },
    ];

    return (
        <div className={`contact-page ${themeMode === 'dark' ? 'dark-mode' : ''}`}>
            {/* Hero Section */}
            <section className="contact-hero">
                <div className="container">
                    <div className="contact-hero-content">
                        <span className="hero-badge">
                            <FontAwesomeIcon icon={faHeadset} />
                            Get in Touch
                        </span>
                        <h1>We'd love to hear from you</h1>
                        <p>
                            Have questions about our platform? Need a custom solution?
                            Our team is here to help you succeed with your messaging needs.
                        </p>
                    </div>
                </div>
                <div className="hero-pattern"></div>
            </section>

            {/* Main Contact Section */}
            <section className="contact-main">
                <div className="container">
                    <div className="contact-grid">
                        {/* Contact Form */}
                        <div className="contact-form-wrapper">
                            <div className="form-header">
                                <h2>Send us a message</h2>
                                <p>Fill out the form below and we'll get back to you within 24 hours.</p>
                            </div>

                            {submitted ? (
                                <div className="success-message-large">
                                    <div className="success-icon">
                                        <FontAwesomeIcon icon={faCheckCircle} />
                                    </div>
                                    <h3>Thank You!</h3>
                                    <p>Your message has been sent successfully. We'll get back to you shortly.</p>
                                    <button
                                        className="button-primary"
                                        onClick={() => setSubmitted(false)}
                                    >
                                        Send Another Message
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="contact-form">
                                    <div className="form-row two-col">
                                        <div className="form-group">
                                            <label htmlFor="firstName">First Name *</label>
                                            <input
                                                type="text"
                                                id="firstName"
                                                name="firstName"
                                                value={formData.firstName}
                                                onChange={handleChange}
                                                className={errors.firstName ? "error" : ""}
                                                placeholder="John"
                                            />
                                            {errors.firstName && <span className="error-message">{errors.firstName}</span>}
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="lastName">Last Name *</label>
                                            <input
                                                type="text"
                                                id="lastName"
                                                name="lastName"
                                                value={formData.lastName}
                                                onChange={handleChange}
                                                className={errors.lastName ? "error" : ""}
                                                placeholder="Doe"
                                            />
                                            {errors.lastName && <span className="error-message">{errors.lastName}</span>}
                                        </div>
                                    </div>

                                    <div className="form-row two-col">
                                        <div className="form-group">
                                            <label htmlFor="email">Email Address *</label>
                                            <input
                                                type="email"
                                                id="email"
                                                name="email"
                                                value={formData.email}
                                                onChange={handleChange}
                                                className={errors.email ? "error" : ""}
                                                placeholder="john@example.com"
                                            />
                                            {errors.email && <span className="error-message">{errors.email}</span>}
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="phone">Phone Number</label>
                                            <input
                                                type="tel"
                                                id="phone"
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleChange}
                                                className={errors.phone ? "error" : ""}
                                                placeholder="+1 (555) 123-4567"
                                            />
                                            {errors.phone && <span className="error-message">{errors.phone}</span>}
                                        </div>
                                    </div>

                                    <div className="form-row two-col">
                                        <div className="form-group">
                                            <label htmlFor="company">Company</label>
                                            <input
                                                type="text"
                                                id="company"
                                                name="company"
                                                value={formData.company}
                                                onChange={handleChange}
                                                placeholder="Your Company"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="inquiryType">Inquiry Type</label>
                                            <select
                                                id="inquiryType"
                                                name="inquiryType"
                                                value={formData.inquiryType}
                                                onChange={handleChange}
                                            >
                                                {inquiryTypes.map(type => (
                                                    <option key={type.value} value={type.value}>
                                                        {type.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="subject">Subject</label>
                                        <input
                                            type="text"
                                            id="subject"
                                            name="subject"
                                            value={formData.subject}
                                            onChange={handleChange}
                                            placeholder="What is this regarding?"
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="message">Message *</label>
                                        <textarea
                                            id="message"
                                            name="message"
                                            value={formData.message}
                                            onChange={handleChange}
                                            className={errors.message ? "error" : ""}
                                            placeholder="Tell us how we can help you..."
                                            rows={5}
                                        />
                                        {errors.message && <span className="error-message">{errors.message}</span>}
                                        <span className="char-count">
                                            {formData.message.length} characters
                                        </span>
                                    </div>

                                    <div className="form-group">
                                        <label>Preferred Contact Method</label>
                                        <div className="radio-group">
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="preferredContact"
                                                    value="email"
                                                    checked={formData.preferredContact === "email"}
                                                    onChange={handleChange}
                                                />
                                                <span>Email</span>
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="preferredContact"
                                                    value="phone"
                                                    checked={formData.preferredContact === "phone"}
                                                    onChange={handleChange}
                                                />
                                                <span>Phone</span>
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="preferredContact"
                                                    value="any"
                                                    checked={formData.preferredContact === "any"}
                                                    onChange={handleChange}
                                                />
                                                <span>Either is fine</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group consent-checkbox">
                                        <label className="checkbox-label">
                                            <input type="checkbox" required />
                                            <span>I agree to receive communications from BizNotify about my inquiry.</span>
                                        </label>
                                    </div>

                                    <button
                                        type="submit"
                                        className="submit-btn"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <span className="spinner"></span>
                                                Sending...
                                            </>
                                        ) : (
                                            <>
                                                <FontAwesomeIcon icon={faPaperPlane} />
                                                Send Message
                                            </>
                                        )}
                                    </button>
                                    {errors.submit && <span className="error-message">{errors.submit}</span>}
                                </form>
                            )}
                        </div>

                        {/* Contact Info Sidebar */}
                        <div className="contact-sidebar">
                            <div className="contact-info-card">
                                <h3>
                                    <FontAwesomeIcon icon={faBuilding} />
                                    Contact Information
                                </h3>
                                <div className="contact-info-list">
                                    {contactInfo.map((info, index) => (
                                        <div key={index} className="info-item">
                                            <div className="info-icon">
                                                <FontAwesomeIcon icon={info.icon} />
                                            </div>
                                            <div className="info-content">
                                                <h4>{info.title}</h4>
                                                {info.lines.map((line, i) => (
                                                    <p key={i}>{line}</p>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="social-card">
                                <h3>Follow Us</h3>
                                <div className="social-links-large">
                                    <a href="#" className="social-link twitter">
                                        <FontAwesomeIcon icon={faTwitter} />
                                    </a>
                                    <a href="#" className="social-link linkedin">
                                        <FontAwesomeIcon icon={faLinkedin} />
                                    </a>
                                    <a href="#" className="social-link facebook">
                                        <FontAwesomeIcon icon={faFacebook} />
                                    </a>
                                    <a href="#" className="social-link instagram">
                                        <FontAwesomeIcon icon={faInstagram} />
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default ContactUs;
