// /sign-up: our own sign-up form (Clerk still does the work underneath, via useSignUp()).
// Every field is required: first name, surname, email, phone number and password. Clerk then
// emails a 6-digit code, and the account is only created once that code is entered.
// "Continue with Google" creates the account as soon as Google confirms the email, so anyone
// without a name or phone number is sent to /account/complete before they can use it.
// The phone number is kept (unverified) in the account's unsafeMetadata: Clerk's text-message
// checks are a paid add-on.
import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ClerkLoading, Show, useSignUp } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { checkEmail, checkName, checkPassword, checkPhone, NAME_MAX, PASSWORD_MIN } from "../../utils/profile";
import { clerkMessage, GoOn, useAfterSignIn, useCustomerAuthPage } from "./authShared";
import { DetailsForm, PHONE_HINT } from "./DetailsForm";
import { Field } from "./Field";
import "./Account.css";

export default function SignUpPage() {
  const { afterSignIn, nextQuery } = useAfterSignIn();
  useCustomerAuthPage("Create an account");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading sign-up…" />
      </ClerkLoading>

      <Show when="signed-out">
        <div className="auth-centre">
          <h1 className="page-title">Create an account</h1>
          <p className="account-intro">
            Save your orders and see them any time. This is a demo store: accounts are free and nothing is
            really sold.
          </p>
          <SignUpFlow nextQuery={nextQuery} />
        </div>
      </Show>

      <Show when="signed-in">
        <GoOn to={afterSignIn} nextQuery={nextQuery} />
      </Show>
    </div>
  );
}

type Values = { firstName: string; lastName: string; email: string; phone: string; password: string };
type Errors = Partial<Record<keyof Values | "code" | "form", string>>;
const EMPTY: Values = { firstName: "", lastName: "", email: "", phone: "", password: "" };

function SignUpFlow({ nextQuery }: { nextQuery: string }) {
  const { signUp, fetchStatus } = useSignUp();
  const [step, setStep] = useState<"details" | "code">("details");
  const [errors, setErrors] = useState<Errors>({});
  const [note, setNote] = useState("");
  // What was typed, so going back from the code step doesn't empty the form (never the password)
  const typed = useRef<Values>(EMPTY);
  const busy = fetchStatus === "fetching";

  // Came back from Google, but Google didn't give us a name: finish the sign-up here
  if (signUp.status === "missing_requirements" && signUp.verifications.externalAccount.status === "verified") {
    return (
      <div className="signup-card">
        <h2>Nearly there</h2>
        <p className="signup-text">Add your name and phone number to finish creating your account.</p>
        <DetailsForm
          initial={{ firstName: signUp.firstName ?? "", lastName: signUp.lastName ?? "", phone: "" }}
          submitLabel="Create account"
          onSave={async (d) => {
            const updated = await signUp.update({
              firstName: d.firstName,
              lastName: d.lastName,
              unsafeMetadata: { ...signUp.unsafeMetadata, phone: d.phone },
            });
            if (updated.error) return clerkMessage(updated.error);
            const done = await signUp.finalize();
            return done.error ? clerkMessage(done.error) : null;
          }}
        />
      </div>
    );
  }

  async function withGoogle() {
    setErrors({});
    const origin = window.location.origin;
    const { error } = await signUp.sso({
      strategy: "oauth_google",
      redirectCallbackUrl: `${origin}/sso-callback${nextQuery}`,
      redirectUrl: `${origin}/account/complete${nextQuery}`,
    });
    if (error) setErrors({ form: clerkMessage(error) });
  }

  async function submitDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: keyof Values) => String(data.get(k) ?? "");
    typed.current = { ...EMPTY, firstName: get("firstName"), lastName: get("lastName"), email: get("email"), phone: get("phone") };

    const first = checkName(get("firstName"), "first name");
    const last = checkName(get("lastName"), "surname");
    const email = checkEmail(get("email"));
    const phone = checkPhone(get("phone"));
    const password = checkPassword(get("password"));
    const found: Errors = {};
    if ("error" in first) found.firstName = first.error;
    if ("error" in last) found.lastName = last.error;
    if ("error" in email) found.email = email.error;
    if ("error" in phone) found.phone = phone.error;
    if ("error" in password) found.password = password.error;
    setErrors(found);
    if ("error" in first || "error" in last || "error" in email || "error" in phone || "error" in password) {
      // Move to the first problem, so keyboard and screen reader users find it
      const firstBad = (["firstName", "lastName", "email", "phone", "password"] as const).find((k) => found[k]);
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${firstBad}"]`)?.focus();
      return;
    }

    const created = await signUp.password({
      emailAddress: email.value,
      password: password.value,
      firstName: first.value,
      lastName: last.value,
      unsafeMetadata: { phone: phone.value },
    });
    if (created.error) return setErrors({ form: clerkMessage(created.error) });

    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) return setErrors({ form: clerkMessage(sent.error) });
    setNote("");
    setStep("code");
  }

  async function submitCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return setErrors({ code: "Enter the 6-digit code from the email." });
    setErrors({});

    const checked = await signUp.verifications.verifyEmailCode({ code });
    if (checked.error) return setErrors({ code: clerkMessage(checked.error, "That code didn't work. Please try again.") });
    // Everything's in: turn the sign-up into a signed-in account (the page then moves on)
    const done = await signUp.finalize();
    if (done.error) setErrors({ form: clerkMessage(done.error) });
  }

  async function resend() {
    setErrors({});
    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) setErrors({ form: clerkMessage(sent.error) });
    else setNote("We've sent a new code.");
  }

  if (step === "code") {
    return (
      <div className="signup-card">
        <h2>Check your email</h2>
        <p className="signup-text">
          We've sent a 6-digit code to <strong>{typed.current.email.trim()}</strong>. Enter it to finish
          creating your account.
        </p>
        <form className="profile-form" onSubmit={submitCode} noValidate>
          {errors.form && <p className="profile-error" role="alert">{errors.form}</p>}
          <Field name="code" label="Code" autoComplete="one-time-code" inputMode="numeric"
            error={errors.code} maxLength={8} />
          <p className="profile-status" role="status">{note}</p>
          <button type="submit" className="btn" disabled={busy}>{busy ? "Checking…" : "Create account"}</button>
          <div className="signup-links">
            <button type="button" className="link-btn" onClick={resend} disabled={busy}>Send a new code</button>
            <button type="button" className="link-btn" onClick={() => { setErrors({}); setStep("details"); }}>
              Use a different email
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="signup-card">
      <button type="button" className="btn btn-outline signup-google" onClick={withGoogle} disabled={busy}>
        <GoogleMark /> Continue with Google
      </button>
      <p className="signup-or"><span>or</span></p>

      <form className="profile-form" onSubmit={submitDetails} noValidate aria-label="Create an account">
        {errors.form && <p className="profile-error" role="alert">{errors.form}</p>}
        <div className="signup-names">
          <Field name="firstName" label="First name" autoComplete="given-name"
            defaultValue={typed.current.firstName} error={errors.firstName} maxLength={NAME_MAX} />
          <Field name="lastName" label="Surname" autoComplete="family-name"
            defaultValue={typed.current.lastName} error={errors.lastName} maxLength={NAME_MAX} />
        </div>
        <Field name="email" label="Email address" type="email" inputMode="email" autoComplete="email"
          defaultValue={typed.current.email} error={errors.email} maxLength={254} />
        <Field name="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel"
          defaultValue={typed.current.phone} error={errors.phone} maxLength={25} hint={PHONE_HINT} />
        <Field name="password" label="Password" type="password" autoComplete="new-password"
          error={errors.password} maxLength={72} hint={`At least ${PASSWORD_MIN} characters.`} />
        {/* Clerk's bot protection puts its check here if it's ever switched on */}
        <div id="clerk-captcha" />
        <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait…" : "Continue"}</button>
      </form>

      <p className="signup-switch">
        Already have an account? <Link to={`/sign-in${nextQuery}`}>Sign in</Link>
      </p>
    </div>
  );
}

// Google's "G", drawn in its own colours as Google's sign-in guidelines ask
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-3.9 7-9.7 7-17.1z" />
      <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
