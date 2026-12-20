// /account/profile: a signed-in customer's details (email, first name, surname, phone).
// Names are Clerk's own fields. The phone number is kept in the account's "unsafeMetadata" (extra
// details the signed-in user may edit themselves): Clerk's built-in phone feature confirms numbers by
// text message, which is a paid add-on, so here the number is unverified (fine for a demo shop).
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { ClerkLoading, Show, useClerk, useUser } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { checkName, checkPhone, NAME_MAX } from "../../utils/profile";
import { useCustomerAuthPage } from "./authShared";
import "./Account.css";

export default function ProfilePage() {
  useCustomerAuthPage("Your profile");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading your profile…" />
      </ClerkLoading>
      <Show when="signed-out">
        <Navigate to="/sign-in?next=profile" replace />
      </Show>
      <Show when="signed-in">
        <Profile />
      </Show>
    </div>
  );
}

type Errors = Partial<Record<"firstName" | "lastName" | "phone" | "form", string>>;

function Profile() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  if (!user) return null;

  const phone = typeof user.unsafeMetadata.phone === "string" ? user.unsafeMetadata.phone : "";

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    const data = new FormData(e.currentTarget);
    const first = checkName(String(data.get("firstName") ?? ""), "first name");
    const last = checkName(String(data.get("lastName") ?? ""), "surname");
    const tel = checkPhone(String(data.get("phone") ?? ""));
    const found: Errors = {};
    if ("error" in first) found.firstName = first.error;
    if ("error" in last) found.lastName = last.error;
    if ("error" in tel) found.phone = tel.error;
    setErrors(found);
    if ("error" in first || "error" in last || "error" in tel) return;

    setSaving(true);
    try {
      await user.update({
        firstName: first.value,
        lastName: last.value,
        // Clerk replaces the whole object, so keep anything else already in it
        unsafeMetadata: { ...user.unsafeMetadata, phone: tel.value },
      });
      setEditing(false);
      setSaved(true);
      setTimeout(() => editButton.current?.focus());
    } catch (err) {
      const message = (err as { errors?: { longMessage?: string }[] }).errors?.[0]?.longMessage;
      setErrors({ form: message ?? "Sorry, your profile couldn't be saved. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="profile-title" className="profile">
      <p className="profile-back">
        <Link to="/account"><span aria-hidden="true">←</span> Your account</Link>
      </p>
      <h1 id="profile-title" className="page-title">Your profile</h1>

      {!editing ? (
        <>
          <dl className="profile-details">
            <div>
              <dt>Email</dt>
              <dd>{user.primaryEmailAddress?.emailAddress ?? "Not set"}</dd>
            </div>
            <div>
              <dt>First name</dt>
              <dd>{user.firstName || <span className="profile-empty">Not set</span>}</dd>
            </div>
            <div>
              <dt>Surname</dt>
              <dd>{user.lastName || <span className="profile-empty">Not set</span>}</dd>
            </div>
            <div>
              <dt>Phone number</dt>
              <dd>
                {phone || <span className="profile-empty">Not set</span>}
                {phone && <span className="profile-tag">Not verified (demo)</span>}
              </dd>
            </div>
          </dl>
          <p className="profile-status" role="status">{saved ? "Profile saved." : ""}</p>
          <div className="account-actions">
            <button
              ref={editButton}
              type="button"
              className="btn"
              onClick={() => { setEditing(true); setSaved(false); setErrors({}); }}
            >
              Edit details
            </button>
            <button type="button" className="btn btn-outline" onClick={() => openUserProfile()}>
              Change email or password
            </button>
          </div>
        </>
      ) : (
        <form className="profile-form" onSubmit={save} noValidate>
          {errors.form && <p className="profile-error" role="alert">{errors.form}</p>}
          <p className="profile-email">
            Email: <strong>{user.primaryEmailAddress?.emailAddress}</strong>{" "}
            <small>(change it with “Change email or password”, as a new email needs confirming)</small>
          </p>
          <Field name="firstName" label="First name" autoComplete="given-name"
            defaultValue={user.firstName ?? ""} error={errors.firstName} maxLength={NAME_MAX} />
          <Field name="lastName" label="Surname" autoComplete="family-name"
            defaultValue={user.lastName ?? ""} error={errors.lastName} maxLength={NAME_MAX} />
          <Field name="phone" label="Phone number (optional)" autoComplete="tel" type="tel"
            defaultValue={phone} error={errors.phone} maxLength={25}
            hint="Not verified: this is a demo store, so nobody will call or text you." />
          <div className="account-actions">
            <button type="submit" className="btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className="btn btn-outline" disabled={saving}
              onClick={() => { setEditing(false); setErrors({}); }}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function Field(props: {
  name: string; label: string; defaultValue: string; error?: string; hint?: string;
  autoComplete: string; type?: string; maxLength: number;
}) {
  const { name, label, error, hint } = props;
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <label className="profile-field">
      {label}
      {hint && <small id={`${name}-hint`}>{hint}</small>}
      <input
        name={name}
        type={props.type ?? "text"}
        defaultValue={props.defaultValue}
        autoComplete={props.autoComplete}
        maxLength={props.maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {error && <span id={`${name}-error`} className="profile-field-error">{error}</span>}
    </label>
  );
}
