import Header from "./Header";
import "./common.css";

export function AppShell({children}){
  return <>
    <Header/>
    <main>{children}</main>

    <footer className="site-footer">
      <div className="container site-footer-inner">

        <div className="site-footer-main">
          <div className="site-footer-brand">
            <img
              src="/BD_ICON_NEWFOOTER.png"
              alt="Bhattadev University"
              className="site-footer-logo"
            />

            <div className="site-footer-brand-copy">
              <strong>BHATTADEVEXAMVAULT</strong>
              <span>Your academic archive for Bhattadev University students.</span>
            </div>
          </div>

          <div className="site-footer-message">
            <strong>Study. Share. Grow.</strong>
            <div></div>
            <span>Built for students.</span>
          </div>
        </div>

        <div className="site-footer-bottom">
          <div className="site-footer-copyright">
            <span>© 2026 BHATTADEVEXAMVAULT</span>
            <span className="site-footer-dot">•</span>
            <span>Bhattadev University, Bajali</span>
          </div>

          <nav className="site-footer-links" aria-label="Footer navigation">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/contact">Contact</a>
          </nav>
        </div>

      </div>
    </footer>
  </>
}
