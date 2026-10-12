import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Paperclip,
  Send,
  Upload,
  X
} from "lucide-react";
import "./contact.css";

const ISSUE_TYPES = [
  "Incorrect Paper Information",
  "Wrong Question Paper",
  "Broken / Unavailable PDF",
  "Missing Question Paper",
  "Duplicate Question Paper",
  "Contribution Issue",
  "Search / Filter Problem",
  "Website Bug",
  "Other"
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_DESCRIPTION_LENGTH = 1000;

export default function Contact() {
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    issueType: "",
    subject: "",
    description: ""
  });

  const [attachment, setAttachment] = useState(null);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle");

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value
    }));

    if (error) setError("");
  }

  function handleFile(event) {
    const file = event.target.files?.[0];

    setFileError("");

    if (!file) {
      setAttachment(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg"
    ];

    if (!allowedTypes.includes(file.type)) {
      setFileError("Only PNG, JPG/JPEG, and PDF files are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setFileError("Attachment must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setAttachment(file);
  }

  function removeAttachment() {
    setAttachment(null);
    setFileError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");

    if (!form.name.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!form.email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    const gmailPattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9.]*[a-zA-Z0-9])?@gmail\.com$/;

    if (!gmailPattern.test(form.email.trim()) ||
        form.email.trim().split("@")[0].includes("..") ||
        form.email.trim().split("@")[0].length > 30) {
      setError("Please use a valid Gmail address.");
      return;
    }

    if (!form.issueType) {
      setError("Please select an issue type.");
      return;
    }

    if (!form.subject.trim()) {
      setError("Please enter a subject.");
      return;
    }

    if (!form.description.trim()) {
      setError("Please describe the issue.");
      return;
    }

    if (form.description.length > MAX_DESCRIPTION_LENGTH) {
      setError("Description must be 1000 characters or less.");
      return;
    }

    setStatus("sending");

    try {
      const data = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        data.append(key, value);
      });

      data.append("pageUrl", window.location.href);

      if (attachment) {
        data.append("attachment", attachment);
      }

      const response = await fetch("/api/contact", {
        method: "POST",
        body: data
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to send your message.");
      }

      setStatus("success");

      setForm({
        name: "",
        email: "",
        issueType: "",
        subject: "",
        description: ""
      });

      setAttachment(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setStatus("error");
      setError(err.message || "Something went wrong. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <div className="page contact-page">
        <div className="container contact-container">
          <span className="eyebrow">CONTACT</span>

          <div className="contact-success">
            <div className="contact-success-icon">
              <CheckCircle2 size={30} />
            </div>

            <h1>Report Sent</h1>

            <p>
              Thank you for contacting BHATTADEV EXAM VAULT. Your message has
              been received and will be reviewed by our team.
            </p>

            <button
              type="button"
              className="contact-secondary-btn"
              onClick={() => setStatus("idle")}
            >
              Send Another Message
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page contact-page">
      <div className="container contact-container">
        <span className="eyebrow">CONTACT</span>

        <h1>Get in Touch</h1>

        <p className="contact-intro">
          Found an issue, incorrect information, broken document, or something
          that needs attention? Let us know.
        </p>

        <form className="contact-form" onSubmit={handleSubmit}>
          <div className="contact-form-header">
            <div>
              <h2>Report an Issue or Send a Message</h2>
              <p>
                Use this form to report problems, suggest corrections, or
                contact the BHATTADEV EXAM VAULT team.
              </p>
            </div>
          </div>

          <div className="contact-form-grid">
            <label className="contact-field">
              <span>Your Name <b>*</b></span>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter your name"
                maxLength={100}
                autoComplete="name"
              />
            </label>

            <label className="contact-field">
              <span>Email Address <b>*</b></span>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@gmail.com"
                maxLength={160}
                autoComplete="email"
              />
            </label>

            <label className="contact-field">
              <span>Issue Type <b>*</b></span>
              <select
                name="issueType"
                value={form.issueType}
                onChange={handleChange}
              >
                <option value="">Select an issue</option>

                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="contact-field">
              <span>Subject <b>*</b></span>
              <input
                type="text"
                name="subject"
                value={form.subject}
                onChange={handleChange}
                placeholder="Briefly describe the issue"
                maxLength={160}
              />
            </label>
          </div>

          <label className="contact-field contact-description">
            <span>Describe the issue <b>*</b></span>

            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Tell us what happened and include any useful details..."
              maxLength={MAX_DESCRIPTION_LENGTH}
              rows={6}
            />

            <small className="contact-counter">
              {form.description.length}/{MAX_DESCRIPTION_LENGTH}
            </small>
          </label>

          <div className="contact-upload-section">
            <div className="contact-upload-label">
              <span>Attachment</span>
              <small>Optional</small>
            </div>

            {!attachment ? (
              <label className="contact-file-drop">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.pdf"
                  onChange={handleFile}
                />

                <span className="contact-upload-icon">
                  <Upload size={20} />
                </span>

                <strong>Click to upload</strong>
                <small>
                  PNG, JPG/JPEG, or PDF · Maximum 5MB
                </small>
              </label>
            ) : (
              <div className="contact-file-selected">
                <div className="contact-file-icon">
                  <FileText size={18} />
                </div>

                <div className="contact-file-info">
                  <strong>{attachment.name}</strong>
                  <small>
                    {(attachment.size / (1024 * 1024)).toFixed(2)} MB
                  </small>
                </div>

                <button
                  type="button"
                  className="contact-file-remove"
                  onClick={removeAttachment}
                  aria-label="Remove attachment"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {fileError && (
              <p className="contact-error">{fileError}</p>
            )}
          </div>

          {error && (
            <div className="contact-error-box">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="contact-form-footer">
            <button
              type="submit"
              className="contact-submit"
              disabled={status === "sending"}
            >
              {status === "sending" ? (
                "Sending..."
              ) : (
                <>
                  <Send size={15} />
                  Send Report
                </>
              )}
            </button>

            <span className="contact-response-note">
              <Paperclip size={13} />
              We usually respond as soon as possible.
            </span>
          </div>
        </form>

        <div className="contact-bottom-grid">
          <div>
            <strong>Academic Contributions</strong>
            <p>
              Have previous year question papers? Submit them through the
              Contribute section.
            </p>
          </div>

          <div>
            <strong>Need help with a paper?</strong>
            <p>
              Include the paper name, semester, year, or page URL when
              reporting an issue.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}



