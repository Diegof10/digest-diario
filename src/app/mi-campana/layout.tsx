import "./campana.css";
import TemaBoot from "@/components/mi-campana/TemaBoot";

const scriptTema = `(function(){try{var t=localStorage.getItem("mi-campana-theme");document.documentElement.setAttribute("data-mc-theme",t==="light"?"light":"dark");}catch(e){}})();`;

export default function CampanaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mc-root">
      <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      <TemaBoot />
      {children}
    </div>
  );
}
