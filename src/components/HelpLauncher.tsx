import { useState } from "react";
import { useLocation } from "react-router-dom";
import HelpDrawer from "./HelpDrawer";
import { ChatIcon } from "./Icons";

export default function HelpLauncher() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  if (pathname.startsWith("/product/")) return null;

  return (
    <>
      {/* A small round icon so it covers as little of the page as possible;
          on desktop the word "Help" slides out when you hover or tab to it */}
      <button type="button" className="help-launcher" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <ChatIcon className="help-launcher-icon" />
        <span className="help-launcher-text">Help</span>
      </button>
      <HelpDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}