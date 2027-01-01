"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const CONTACT_EMAIL = "faisal.eng41@gmail.com";
const X_URL = "";
const CONTRA_URL = "";
const LINKEDIN_URL = "";

type FormErrors = { name?: string; email?: string; message?: string };

export function ContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [emailCopied, setEmailCopied] = useState(false);

  const clearError = (field: keyof FormErrors) =>
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  const reset = () => {
    setName("");
    setEmail("");
    setMessage("");
    setAgreed(false);
    setSent(false);
    setErrors({});
  };

  const handleClose = () => {
    onClose();
    reset();
  };

  const handleSubmit = async () => {
    const newErrors: FormErrors = {};
    if (!name.trim()) newErrors.name = "Please fill out this field.";
    if (!email.trim()) newErrors.email = "Please fill out this field.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = "Please write your email address correctly.";
    if (!message.trim()) newErrors.message = "Please fill out this field.";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || !agreed) return;

    setSending(true);
    try {
      await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      setSent(true);
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const copyEmail = () => {
    navigator.clipboard.writeText(CONTACT_EMAIL);
    setEmailCopied(true);
    setTimeout(() => setEmailCopied(false), 2000);
  };

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-6"
        style={{ background: "var(--modal-overlay-bg)", backdropFilter: "blur(8px)" }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div
          className="relative flex w-full overflow-hidden"
          style={{
            maxWidth: "1600px",
            height: "93vh",
            boxShadow: "0 40px 100px rgba(0,0,0,0.6)",
          }}
        >
          {/* LEFT — form */}
          <div
            className="flex flex-col justify-start"
            style={{
              width: "50%",
              background: "var(--modal-left-bg)",
              padding: "60px 140px 60px 140px",
              animation: "slideLeft 0.42s cubic-bezier(0.22,1,0.36,1) both",
            }}
          >
            <div style={{ marginBottom: "-20px" }}>
              <h2
                className="uppercase"
                style={{
                  color: "var(--modal-heading-color)",
                  fontFamily: "var(--font-portfolio-sans), sans-serif",
                  fontWeight: 800,
                  fontSize: "clamp(6rem,5vw,4.6rem)",
                  lineHeight: "0.9",
                  letterSpacing: "-0.02em",
                  marginLeft: "6rem",
                }}
              >
                GET IN
              </h2>
              <p
                style={{
                  fontFamily: "var(--font-portfolio-script), cursive",
                  fontSize: "clamp(6.5rem,4.6vw,4.2rem)",
                  color: "var(--modal-script-color)",
                  lineHeight: "1.05",
                  marginTop: "4px",
                  marginLeft: "14rem",
                }}
              >
                Touch
              </p>
            </div>

            <div className="flex gap-7 mb-1">
              <div className="relative w-[300px] flex flex-col">
                <input
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError("name");
                  }}
                  className="w-full bg-transparent text-[14px] font-light px-5 py-4 outline-none transition-colors duration-200"
                  style={{
                    color: "var(--modal-input-text-color)",
                    border: errors.name
                      ? "1px solid var(--modal-input-border-error-color)"
                      : "1px solid var(--modal-input-border-color)",
                    borderRadius: "0px",
                    fontFamily: "var(--font-portfolio-sans), sans-serif",
                    letterSpacing: "0.01em",
                  }}
                  onFocus={(e) =>
                    (e.target.style.borderColor = errors.name
                      ? "var(--modal-input-border-error-color)"
                      : "var(--modal-input-border-focus-color)")
                  }
                  onBlur={(e) =>
                    (e.target.style.borderColor = errors.name
                      ? "var(--modal-input-border-error-color)"
                      : "var(--modal-input-border-color)")
                  }
                />
                {errors.name && (
                  <p
                    className="text-[12px]"
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      marginTop: "6px",
                      color: "var(--modal-error-text-color)",
                      fontFamily: "var(--font-portfolio-sans)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="relative w-[300px] flex flex-col">
                <input
                  type="email"
                  placeholder="Your email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearError("email");
                  }}
                  className="w-full bg-transparent text-[14px] font-light px-5 py-4 outline-none transition-colors duration-200"
                  style={{
                    color: "var(--modal-input-text-color)",
                    border: errors.email
                      ? "1px solid var(--modal-input-border-error-color)"
                      : "1px solid var(--modal-input-border-color)",
                    borderRadius: "0px",
                    fontFamily: "var(--font-portfolio-sans), sans-serif",
                    letterSpacing: "0.01em",
                  }}
                  onFocus={(e) =>
                    (e.target.style.borderColor = errors.email
                      ? "var(--modal-input-border-error-color)"
                      : "var(--modal-input-border-focus-color)")
                  }
                  onBlur={(e) =>
                    (e.target.style.borderColor = errors.email
                      ? "var(--modal-input-border-error-color)"
                      : "var(--modal-input-border-color)")
                  }
                />
                {errors.email && (
                  <p
                    className="text-[12px]"
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      marginTop: "6px",
                      color: "var(--modal-error-text-color)",
                      fontFamily: "var(--font-portfolio-sans)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="relative mb-9" style={{ marginTop: "1.5rem" }}>
              <textarea
                placeholder="What can I help you with?"
                rows={6}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clearError("message");
                }}
                className="w-full bg-transparent text-[14px] font-light px-5 py-4 outline-none resize-none"
                style={{
                  color: "var(--modal-input-text-color)",
                  border: errors.message
                    ? "1px solid var(--modal-input-border-error-color)"
                    : "1px solid var(--modal-input-border-color)",
                  borderRadius: "0px",
                  fontFamily: "var(--font-portfolio-sans), sans-serif",
                  letterSpacing: "0.01em",
                }}
                onFocus={(e) =>
                  (e.target.style.borderColor = errors.message
                    ? "var(--modal-input-border-error-color)"
                    : "var(--modal-input-border-focus-color)")
                }
                onBlur={(e) =>
                  (e.target.style.borderColor = errors.message
                    ? "var(--modal-input-border-error-color)"
                    : "var(--modal-input-border-color)")
                }
              />
              {errors.message && (
                <p
                  className="text-[12px]"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    marginTop: "6px",
                    color: "var(--modal-error-text-color)",
                    fontFamily: "var(--font-portfolio-sans)",
                  }}
                >
                  {errors.message}
                </p>
              )}
            </div>

            <label className="flex items-center gap-3 mb-8 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="cursor-pointer appearance-none"
                style={{
                  width: "16px",
                  height: "16px",
                  borderRadius: "50%",
                  border: "1.5px solid var(--modal-checkbox-border-color)",
                  background: agreed ? "var(--modal-checkbox-checked-bg)" : "transparent",
                  transition: "background 0.2s ease",
                }}
              />
              <span
                className="text-[12px]"
                style={{
                  color: "var(--modal-label-text-color)",
                  fontFamily: "var(--font-portfolio-sans), sans-serif",
                  letterSpacing: "0.01em",
                }}
              >
                I&apos;ve accepted the{" "}
                <a
                  href="#"
                  className="underline transition-colors"
                  style={{ color: "var(--modal-label-link-color)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--modal-label-link-hover-color)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--modal-label-link-color)")}
                >
                  privacy policy
                </a>
                .*
              </span>
            </label>

            {sent ? (
              <p
                className="self-start text-[13px] tracking-widest uppercase"
                style={{ color: "var(--modal-sent-text-color)", fontFamily: "var(--font-portfolio-sans)" }}
              >
                ✓ Message sent!
              </p>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={sending}
                className="self-start px-11 bg-transparent transition-all duration-250 disabled:cursor-not-allowed"
                style={{
                  height: "64px",
                  borderRadius: "999px",
                  borderWidth: "1.5px",
                  borderStyle: "solid",
                  borderColor: "var(--modal-submit-border-color)",
                  color: "var(--modal-submit-text-color)",
                  fontFamily: "var(--font-portfolio-sans), sans-serif",
                  fontSize: "12px",
                  fontWeight: 500,
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--modal-submit-hover-bg)";
                  e.currentTarget.style.color = "var(--modal-submit-hover-text-color)";
                  e.currentTarget.style.borderColor = "var(--modal-submit-hover-border-color)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "var(--modal-submit-text-color)";
                  e.currentTarget.style.borderColor = "var(--modal-submit-border-color)";
                }}
              >
                {sending ? "Sending…" : "Submit Message"}
              </button>
            )}
          </div>

          {/* RIGHT — photo + socials */}
          <div
            className="relative h-full flex-1 overflow-hidden"
            style={{ background: "var(--modal-right-bg)", animation: "fadeIn 0.5s ease both" }}
          >
            <Image
              src="/rose.png"
              alt="Faisal"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
              style={{ objectPosition: "50% 20%" }}
            />

            <button
              onClick={handleClose}
              aria-label="Close"
              className="absolute top-6 right-12 flex items-center justify-center rounded-full transition-all duration-200 hover:bg-white/10"
              style={{ width: "58px", height: "58px", background: "var(--modal-close-bg)", border: "none", cursor: "pointer", zIndex: 10 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ stroke: "var(--modal-close-icon-color)" }} strokeWidth="1.8" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="absolute bottom-6 right-12 flex flex-col items-end gap-4">
              <div className="flex gap-6">
                <a
                  href={X_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-full transition-all duration-200 hover:opacity-70 hover:scale-105"
                  style={{ width: "45px", height: "45px", background: "var(--modal-social-bg)", border: "none" }}
                  aria-label="X / Twitter"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" style={{ fill: "var(--modal-social-icon-color)" }}>
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.254 5.622 5.91-5.622Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>

                <a
                  href={CONTRA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-full transition-all duration-200 hover:opacity-70 hover:scale-105"
                  style={{ width: "45px", height: "45px", background: "var(--modal-social-bg)", border: "none" }}
                  aria-label="Contra"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <text x="3" y="19" fontFamily="Georgia, serif" fontSize="20" fontWeight="700" style={{ fill: "var(--modal-social-icon-color)" }}>
                      C
                    </text>
                  </svg>
                </a>

                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-full transition-all duration-200 hover:opacity-70 hover:scale-105"
                  style={{ width: "45px", height: "45px", background: "var(--modal-social-bg)", border: "none" }}
                  aria-label="LinkedIn"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ stroke: "var(--modal-social-icon-color)" }} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                    <rect x="2" y="9" width="4" height="12" />
                    <circle cx="4" cy="4" r="2" />
                  </svg>
                </a>
              </div>

              <p className="text-right" style={{ fontFamily: "var(--font-portfolio-sans)", fontSize: "15px", color: "var(--modal-contact-text-color)", lineHeight: "1.6" }}>
                You can also contact me at
                <br />
                <button
                  onClick={copyEmail}
                  className="underline transition-colors cursor-pointer bg-transparent border-0 p-0"
                  style={{ fontFamily: "var(--font-portfolio-sans)", fontSize: "15px", color: "var(--modal-contact-link-color)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--modal-contact-link-hover-color)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--modal-contact-link-color)")}
                >
                  {CONTACT_EMAIL}
                </button>
              </p>
            </div>
          </div>

          <style>{`
            @keyframes slideLeft {
              from { transform: translateX(-60px); opacity: 0; }
              to   { transform: translateX(0);     opacity: 1; }
            }
            @keyframes fadeIn {
              from { opacity: 0; }
              to   { opacity: 1; }
            }
          `}</style>
        </div>
      </div>

      {emailCopied && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[10000]">
          <div
            className="px-6 py-3 rounded-full text-sm font-medium shadow-lg"
            style={{ background: "var(--toast-bg)", color: "var(--toast-text-color)", fontFamily: "var(--font-portfolio-sans)" }}
          >
            ✓ Email copied!
          </div>
        </div>
      )}
    </>
  );
}