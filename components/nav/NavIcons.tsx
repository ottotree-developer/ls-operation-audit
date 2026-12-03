/* 18px line icons for the sidebar — one stroke weight, no fills. */
const P = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const Icons = {
  home: <svg {...P}><path d="M3.5 10.5 12 4l8.5 6.5" /><path d="M5.5 9v10.5h13V9" /><path d="M10 19.5v-5h4v5" /></svg>,
  dashboard: <svg {...P}><rect x="3.5" y="3.5" width="7" height="9" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.5" /></svg>,
  history: <svg {...P}><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4.5V8h3.5" /><path d="M12 8v4.2l2.8 1.8" /></svg>,
  outlets: <svg {...P}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></svg>,
  team: <svg {...P}><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" /><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.9c1.6.6 2.7 2 3 4.6" /></svg>,
  menu: <svg {...P} width={20} height={20}><path d="M4 6.5h16M4 12h16M4 17.5h16" /></svg>,
  close: <svg {...P}><path d="M6 6l12 12M18 6 6 18" /></svg>,
  signout: <svg {...P} width={16} height={16}><path d="M14 4.5h4.5v15H14" /><path d="M10 8l-4 4 4 4M6 12h9" /></svg>,
};
