// The name + phone form, used on the profile page, "Finish creating your account", and when a
// Google sign-up comes back without a name. Checks everything before calling onSave.
import { useState, type FormEvent, type ReactNode } from "react";
import { checkName, checkPhone, NAME_MAX } from "../../utils/profile";
import { Field } from "./Field";

export interface Details {
  firstName: string;
  lastName: string;
  phone: string;
}

type Errors = Partial<Record<keyof Details | "form", string>>;

export const PHONE_HINT = "Not verified: this is a demo store, so nobody will call or text you.";

export function DetailsForm(props: {
  initial: Details;
  submitLabel: string;
  /** Saves the (already checked) details; returns an error message, or null when saved. */
  onSave: (details: Details) => Promise<string | null>;
  onCancel?: () => void;
  children?: ReactNode;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const first = checkName(String(data.get("firstName") ?? ""), "first name");
    const last = checkName(String(data.get("lastName") ?? ""), "surname");
    const phone = checkPhone(String(data.get("phone") ?? ""));
    const found: Errors = {};
    if ("error" in first) found.firstName = first.error;
    if ("error" in last) found.lastName = last.error;
    if ("error" in phone) found.phone = phone.error;
    setErrors(found);
    if ("error" in first || "error" in last || "error" in phone) return;

    setSaving(true);
    const problem = await props.onSave({ firstName: first.value, lastName: last.value, phone: phone.value });
    setSaving(false);
    if (problem) setErrors({ form: problem });
  }

  return (
    <form className="profile-form" onSubmit={submit} noValidate>
      {errors.form && <p className="profile-error" role="alert">{errors.form}</p>}
      {props.children}
      <Field name="firstName" label="First name" autoComplete="given-name"
        defaultValue={props.initial.firstName} error={errors.firstName} maxLength={NAME_MAX} />
      <Field name="lastName" label="Surname" autoComplete="family-name"
        defaultValue={props.initial.lastName} error={errors.lastName} maxLength={NAME_MAX} />
      <Field name="phone" label="Phone number" autoComplete="tel" type="tel" inputMode="tel"
        defaultValue={props.initial.phone} error={errors.phone} maxLength={25} hint={PHONE_HINT} />
      <div className="account-actions">
        <button type="submit" className="btn" disabled={saving}>{saving ? "Saving…" : props.submitLabel}</button>
        {props.onCancel && (
          <button type="button" className="btn btn-outline" disabled={saving} onClick={props.onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
