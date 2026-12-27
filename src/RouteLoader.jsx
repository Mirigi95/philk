
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { HeartbeatLoader } from "react-spinners";

export default function RouteLoader() {
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);

    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  if (!loading) return null;

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-blue-500 backdrop-blur-sm">
     <HeartbeatLoader color="#36d7b7" />
    </div>
  );
}
