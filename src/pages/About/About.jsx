import {BadgeCheck,BookOpenCheck,Heart,ListChecks,ShieldCheck,Lightbulb} from "lucide-react";
import "./about.css";

export default function About(){
  return <div className="page about-page">
    <section className="about-hero">
      <div className="container about-hero-inner">
        <div>
          <span className="eyebrow">ABOUT BHATTADEVEXAMVAULT</span>
          <div className="about-university">Bhattadev University, Bajali</div>
          <h1>A Simple Platform<br/>for Students</h1>
          <p>BHATTADEVEXAMVAULT is a free and easy-to-use platform to access previous year question papers for various departments and courses. Our goal is to help students prepare better by providing a clean, organized, and accessible collection of past examination papers.</p>
        </div>

        <div className="about-art" aria-hidden="true">
          <div className="about-circle"/>
          <div className="about-paper">
            <strong>PYQ</strong>
            <span/>
            <span/>
            <span/>
          </div>
          <div className="about-cap">
            <BookOpenCheck size={34}/>
          </div>
        </div>
      </div>
    </section>

    <section className="container about-features">
      <div className="about-feature">
        <span><BadgeCheck size={20}/></span>
        <strong>Completely Free</strong>
        <small>No signup required.</small>
      </div>
      <div className="about-feature">
        <span><ListChecks size={20}/></span>
        <strong>Well Organized</strong>
        <small>Browse by department, semester, and year.</small>
      </div>
      <div className="about-feature">
        <span><Heart size={20}/></span>
        <strong>For Students</strong>
        <small>Built with students in mind.</small>
      </div>
    </section>

    <section className="container goals">
      <div>
        <h2>Our Goals</h2>
        <ul>
          <li><ShieldCheck size={16}/> Make previous year questions easily accessible.</li>
          <li><ShieldCheck size={16}/> Provide a clean and user-friendly interface.</li>
          <li><ShieldCheck size={16}/> Support students in their academic journey.</li>
        </ul>
      </div>
      <blockquote>“Past questions, brighter futures.”<cite>BHATTADEV EXAM VAULT</cite></blockquote>
    </section>

    <section className="container about-inspiration">
      <div className="about-inspiration-icon" aria-hidden="true">
        <Lightbulb size={22}/>
      </div>
      <div className="about-inspiration-content">
        <span className="eyebrow">ACKNOWLEDGEMENT</span>
        <h2>Idea &amp; Inspiration</h2>
        <p>The idea behind <strong>BHATTADEV EXAM VAULT</strong> was proposed by <strong>Kritartha Kashyap Das</strong>, whose suggestion helped shape the vision behind this platform. The website was developed with the aim of making previous-year question papers more accessible to Bhattadev University students, helping them prepare for examinations with greater ease and convenience.</p>
      </div>
    </section>
  </div>
}
