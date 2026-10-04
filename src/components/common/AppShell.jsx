import Header from "./Header";
import "./common.css";

export function AppShell({children}){
  return <>
    <Header/>
    <main>{children}</main>
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <div className="site-footer-brand">
          <strong>BHATTADEVEXAMVAULT</strong>
          <span>Your academic archive for Bhattadev University students.</span>
        </div>
        <div className="site-footer-divider"/>
        <div className="site-footer-bottom">
          <span>© 2026 BHATTADEVEXAMVAULT</span>
          <span>Made for students</span>
        </div>
      </div>
    </footer>
  </>
}
