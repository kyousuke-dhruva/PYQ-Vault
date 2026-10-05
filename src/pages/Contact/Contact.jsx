import "../legal.css";

export default function Contact(){
  return (
    <div className="page legal-page">
      <div className="container legal-container">
        <span className="eyebrow">CONTACT</span>
        <h1>Get in Touch</h1>

        <p className="legal-intro">
          Have a question, found an issue, or want to help improve
          BHATTADEVEXAMVAULT? We'd be happy to hear from you.
        </p>

        <section>
          <h2>Academic Contributions</h2>
          <p>
            If you have previous year question papers that could help other
            students, you can submit them through the Contribute section of
            the platform.
          </p>
        </section>

        <section>
          <h2>Questions or Issues</h2>
          <p>
            For questions about the platform, incorrect information, broken
            documents, or other issues, please contact the BHATTADEVEXAMVAULT
            team through the appropriate project contact channel.
          </p>
        </section>

        <section>
          <h2>University</h2>
          <p>
            BHATTADEVEXAMVAULT is an academic archive created for students of
            Bhattadev University, Bajali.
          </p>
        </section>
      </div>
    </div>
  );
}

