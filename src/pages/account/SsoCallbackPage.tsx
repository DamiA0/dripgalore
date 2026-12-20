// /sso-callback: where Google sends people back to after "Continue with Google" on /sign-up.
// Clerk finishes the sign-in or sign-up here; then we go to "Finish creating your account", which
// moves straight on if the account already has a name and phone number.
import { HandleSSOCallback } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { useAfterSignIn, useCustomerAuthPage, useGoTo } from "./authShared";
import "./Account.css";

export default function SsoCallbackPage() {
  const { nextQuery } = useAfterSignIn();
  const goTo = useGoTo();
  useCustomerAuthPage("Signing in");

  return (
    <div className="container account">
      <LoadingBlock label="Signing you in…" />
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => goTo(decorateUrl(`/account/complete${nextQuery}`))}
        navigateToSignIn={() => goTo(`/sign-in${nextQuery}`)}
        navigateToSignUp={() => goTo(`/sign-up${nextQuery}`)}
      />
    </div>
  );
}
