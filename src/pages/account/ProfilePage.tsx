// /account/profile: a signed-in customer's details (email, first name, surname, phone).
// Names are Clerk's own fields. The phone number is kept in the account's "unsafeMetadata" (extra
// details the signed-in user may edit themselves): Clerk's built-in phone feature confirms numbers by
// text message, which is a paid add-on, so here the number is unverified (fine for a demo shop).
// All three are required (see RequireComplete), so they can be changed but not removed.
import { useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ClerkLoading, Show, useClerk, useUser } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { phoneOf } from "../../utils/profile";
import { clerkMessage, RequireComplete, useCustomerAuthPage } from "./authShared";
import { DetailsForm } from "./DetailsForm";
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
        <RequireComplete next="profile">
          <Profile />
        </RequireComplete>
      </Show>
    </div>
  );
}

function Profile() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  if (!user) return null;

  const phone = phoneOf(user.unsafeMetadata);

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
              <dd>{user.firstName}</dd>
            </div>
            <div>
              <dt>Surname</dt>
              <dd>{user.lastName}</dd>
            </div>
            <div>
              <dt>Phone number</dt>
              <dd>
                {phone}
                <span className="profile-tag">Not verified (demo)</span>
              </dd>
            </div>
          </dl>
          <p className="profile-status" role="status">{saved ? "Profile saved." : ""}</p>
          <div className="account-actions">
            <button
              ref={editButton}
              type="button"
              className="btn"
              onClick={() => { setEditing(true); setSaved(false); }}
            >
              Edit details
            </button>
            <button type="button" className="btn btn-outline" onClick={() => openUserProfile()}>
              Change email or password
            </button>
          </div>
        </>
      ) : (
        <DetailsForm
          initial={{ firstName: user.firstName ?? "", lastName: user.lastName ?? "", phone }}
          submitLabel="Save"
          onCancel={() => setEditing(false)}
          onSave={async (d) => {
            try {
              await user.update({
                firstName: d.firstName,
                lastName: d.lastName,
                // Clerk replaces the whole object, so keep anything else already in it
                unsafeMetadata: { ...user.unsafeMetadata, phone: d.phone },
              });
            } catch (err) {
              return clerkMessage(err, "Sorry, your profile couldn't be saved. Please try again.");
            }
            setEditing(false);
            setSaved(true);
            setTimeout(() => editButton.current?.focus());
            return null;
          }}
        >
          <p className="profile-email">
            Email: <strong>{user.primaryEmailAddress?.emailAddress}</strong>{" "}
            <small>(change it with “Change email or password”, as a new email needs confirming)</small>
          </p>
        </DetailsForm>
      )}
    </section>
  );
}
