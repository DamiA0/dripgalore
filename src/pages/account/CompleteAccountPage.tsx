// /account/complete: "Finish creating your account". Anyone signed in without a first name,
// surname or phone number (e.g. straight after "Continue with Google") is sent here before they can
// use their account. The Worker applies the same rule before saving orders to an account.
import { Navigate } from "react-router-dom";
import { ClerkLoading, Show, SignOutButton, useUser } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { isProfileComplete, phoneOf } from "../../utils/profile";
import { clerkMessage, useAfterSignIn, useCustomerAuthPage } from "./authShared";
import { DetailsForm } from "./DetailsForm";
import "./Account.css";

export default function CompleteAccountPage() {
  const { afterSignIn, nextQuery } = useAfterSignIn();
  useCustomerAuthPage("Finish creating your account");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading your account…" />
      </ClerkLoading>
      <Show when="signed-out">
        <Navigate to={`/sign-in${nextQuery}`} replace />
      </Show>
      <Show when="signed-in">
        <Finish afterSignIn={afterSignIn} />
      </Show>
    </div>
  );
}

function Finish({ afterSignIn }: { afterSignIn: string }) {
  const { user } = useUser();
  if (!user) return null;
  // Already finished (or just saved): carry on
  if (isProfileComplete(user)) return <Navigate to={afterSignIn} replace />;

  return (
    <section className="auth-centre profile" aria-labelledby="complete-title">
      <h1 id="complete-title" className="page-title">Finish creating your account</h1>
      <p className="account-intro">
        Your account needs your full name and phone number before it's ready to use.
      </p>
      <div className="signup-card">
        <DetailsForm
          initial={{ firstName: user.firstName ?? "", lastName: user.lastName ?? "", phone: phoneOf(user.unsafeMetadata) }}
          submitLabel="Finish"
          onSave={async (d) => {
            try {
              await user.update({
                firstName: d.firstName,
                lastName: d.lastName,
                // Clerk replaces the whole object, so keep anything else already in it
                unsafeMetadata: { ...user.unsafeMetadata, phone: d.phone },
              });
              return null;
            } catch (err) {
              return clerkMessage(err, "Sorry, your details couldn't be saved. Please try again.");
            }
          }}
        >
          <p className="profile-email">
            Signed in as <strong>{user.primaryEmailAddress?.emailAddress}</strong>.{" "}
            <SignOutButton redirectUrl="/sign-in">
              <button type="button" className="link-btn">Not you? Sign out</button>
            </SignOutButton>
          </p>
        </DetailsForm>
      </div>
    </section>
  );
}
