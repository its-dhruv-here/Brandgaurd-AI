import React, { useEffect, useState } from "react";

const paths = {
  arrowRight: <><path d="M4 12h15"/><path d="m13 6 6 6-6 6"/></>,
  bookmark: <path d="M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z"/>,
  chart: <><path d="M3 3v17h18"/><path d="m7 14 4-4 4 3 5-6"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  chevronDown: <path d="m6 9 6 6 6-6"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  edit: <><path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="m16 4 4 4M10 14l1-4 7-7 4 4-7 7-5 1Z"/></>,
  file: <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Z"/><path d="M13 3v7h7M8 14h8M8 17h6"/></>,
  flag: <><path d="M5 21V4m0 1c5-5 9 4 14-1v11c-5 5-9-4-14 1"/></>,
  heart: <path d="M20.4 5.5a4.6 4.6 0 0 0-6.5 0L12 7.4l-1.9-1.9a4.6 4.6 0 0 0-6.5 6.5L12 20l8.4-8a4.6 4.6 0 0 0 0-6.5Z"/>,
  image: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  layers: <><rect x="5" y="3" width="15" height="15" rx="2"/><path d="M4 7a2 2 0 0 0-2 2v10a3 3 0 0 0 3 3h10a2 2 0 0 0 2-2M9 8h7m-7 4h7"/></>,
  message: <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l1.6-3.2A7.5 7.5 0 1 1 20 11.5Z"/>,
  pause: <path d="M9 5v14m6-14v14"/>,
  play: <path d="m8 5 11 7-11 7Z"/>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M4.9 9a8 8 0 0 1 13.2-3.6L20 8M4 16l1.9 2.6A8 8 0 0 0 19.1 15"/></>,
  shield: <><path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z"/><path d="m9.5 12 1.7 1.7 3.3-3.4"/></>,
  upload: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></>,
};

export function Icon({ name, size = 20, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {paths[name]}
    </svg>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

export function useLongWait(pending) {
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!pending) {
      setWaiting(false);
      return;
    }
    const timeout = window.setTimeout(() => setWaiting(true), 5000);
    return () => window.clearTimeout(timeout);
  }, [pending]);

  return pending && waiting;
}

export function Notice({ children, error = false, success = false }) {
  if (!children) return null;
  const className = error ? "notice notice--error" : success ? "notice notice--success" : "notice";
  return (
    <p className={className} role={error ? "alert" : "status"}>
      <Icon name={success ? "check" : "info"} size={16} /> <span>{children}</span>
    </p>
  );
}
