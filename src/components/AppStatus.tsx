import { useEffect, useState } from "react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { UPDATE_EVENT } from "../pwa";

export default function AppStatus() {
  const online = useOnlineStatus();
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const onUpdate = () => setUpdated(true);
    window.addEventListener(UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(UPDATE_EVENT, onUpdate);
  }, []);

  return (
    <>
      {!online && (
        <div className="offline-banner" role="status">
          You're offline. You can still browse saved products, but checkout and help need a connection.
        </div>
      )}
      {updated && (
        <div className="update-toast" role="status">
          A new version of DripGalore is ready.
          <button type="button" onClick={() => window.location.reload()}>Refresh</button>
        </div>
      )}
    </>
  );
}