// One labelled form field with an optional hint and error, linked up for screen readers.
export function Field(props: {
  name: string;
  label: string;
  defaultValue?: string;
  error?: string;
  hint?: string;
  autoComplete: string;
  type?: string;
  inputMode?: "numeric" | "tel" | "email" | "text";
  maxLength: number;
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
        inputMode={props.inputMode}
        defaultValue={props.defaultValue}
        autoComplete={props.autoComplete}
        maxLength={props.maxLength}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {error && <span id={`${name}-error`} className="profile-field-error">{error}</span>}
    </label>
  );
}
