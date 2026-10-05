import "../legal.css";

export default function Terms(){
  return (
    <div className="page legal-page">
      <div className="container legal-container">
        <span className="eyebrow">TERMS OF USE</span>
        <h1>Using the Archive</h1>

        <p className="legal-intro">
          By using BHATTADEVEXAMVAULT, you agree to use the platform
          responsibly and for legitimate academic purposes.
        </p>

        <section>
          <h2>Academic Use</h2>
          <p>
            The platform is intended to help students access and organize
            previous year question papers and other academic resources.
          </p>
        </section>

        <section>
          <h2>Contributions</h2>
          <p>
            Contributors are responsible for the documents and information
            they submit. Submissions may be reviewed before publication.
          </p>
        </section>

        <section>
          <h2>Acceptable Use</h2>
          <p>
            Users must not intentionally misuse the platform, interfere with
            its operation, or submit unlawful, harmful, misleading, or
            unauthorized material.
          </p>
        </section>

        <section>
          <h2>Content Availability</h2>
          <p>
            Documents and other resources may be added, reviewed, updated,
            removed, or reorganized as the archive develops.
          </p>
        </section>

        <section>
          <h2>Changes to These Terms</h2>
          <p>
            These terms may be updated when necessary to reflect changes to
            the platform or its services.
          </p>
        </section>
      </div>
    </div>
  );
}

